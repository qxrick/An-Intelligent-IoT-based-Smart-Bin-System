// ═══════════════════════════════════════════════════════════════
//  MQTT MANAGER  —  SmartBin IoT System
//
//  TOPICS SUBSCRIBED (bin → server):
//    smartbin/discovery/announce        → Bin announces itself, fill, status, GPS
//    smartbin/bin/<mac>/state           → Detailed bin state every 30s
//    smartbin/cloud/bin/<mac>/heartbeat → Heartbeat with fill + GPS
//    smartbin/bin/<mac>/lwt             → LWT: "OFFLINE" when bin disconnects
//    devices/<mac>/data                 → Sensor data every 10s (fill, lat, lon, alt)
//    devices/<mac>/response             → Bin replies to our commands
//    devices/<mac>/status/online        → "online" published on boot (retained)
//
//  TOPICS PUBLISHED (server → bin):
//    devices/<mac>/cmd                  → Commands: open_lid, close_lid, lock_bin,
//                                         unlock_bin, reboot, add_location,
//                                         remove_location, list_locations
// ═══════════════════════════════════════════════════════════════
const mqtt       = require('mqtt')
const SmartBin   = require('../models/SmartBin')
const { emitBinUpdate, emitAlert, emitSystemAlert, emitMqttStatus } = require('../socket/socketManager')
const { triggerBinAlerts } = require('../services/notificationService')
// lazy-load locationService to avoid circular dependency at startup
const getLocationService = () => require('../services/locationService')

// ── Per-MAC mutex to prevent simultaneous auto-registration races ──
// Stores a Promise for each MAC currently being registered
const _registrationLocks = new Map()

const findBinByIdentifier = async (identifier) => {
  if (!identifier) return null
  const idLower = identifier.toLowerCase()
  // 1. Exact clientId match (case-sensitive as stored)
  let bin = await SmartBin.findOne({ clientId: identifier })
  if (bin) return bin
  // 2. MAC address match (lowercase)
  bin = await SmartBin.findOne({ mac: idLower })
  if (bin) return bin
  // 3. smartbin_ prefix → try to match trailing MAC suffix
  if (idLower.startsWith('smartbin_')) {
    const suffix = idLower.substring(9)
    bin = await SmartBin.findOne({ mac: { $regex: new RegExp(suffix.replace(/:/g, ':') + '$', 'i') } })
    if (bin) {
      // Persist the clientId so future lookups hit path 1
      bin.clientId = identifier
      try { await bin.save() } catch (e) { /* ignore duplicate key on concurrent save */ }
      return bin
    }
  }
  // 4. binId fallback – useful for legacy payloads
  bin = await SmartBin.findOne({ binId: identifier.toUpperCase() })
  if (bin) return bin
  return null
}

let client = null
let isConnected = false

// ── Connect to MQTT broker ───────────────────────────────────
const connectMQTT = () => {
  const url      = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883'
  const username = process.env.MQTT_USERNAME
  const password = process.env.MQTT_PASSWORD
  const clientId = process.env.MQTT_CLIENT_ID || `smartbin-server-${Date.now()}`
  const keepalive= parseInt(process.env.MQTT_KEEPALIVE) || 120

  console.log(`🔌 MQTT connecting → ${url}`)

  client = mqtt.connect(url, {
    clientId,
    username,
    password,
    keepalive,
    reconnectPeriod: 5000,
    connectTimeout:  30000,
    clean: true,
  })

  client.on('connect', () => {
    isConnected = true
    console.log('✅ MQTT broker connected')
    emitMqttStatus({ connected: true, broker: process.env.MQTT_BROKER_URL, timestamp: new Date() })
    subscribeToTopics()
  })

  client.on('reconnect', () => console.log('🔄 MQTT reconnecting…'))

  client.on('error', (err) => {
    console.warn('⚠️  MQTT error:', err.message)
    isConnected = false
    emitMqttStatus({ connected: false, reason: err.message, timestamp: new Date() })
  })

  client.on('offline', () => {
    console.warn('📡 MQTT offline')
    isConnected = false
    emitMqttStatus({ connected: false, reason: 'offline', timestamp: new Date() })
  })

  client.on('message', (topic, payloadBuf) => {
    const raw = payloadBuf.toString()
    console.log(`\n📨 MQTT message received`)
    console.log(`   topic  : ${topic}`)
    console.log(`   payload: ${raw.length > 300 ? raw.slice(0, 300) + '…' : raw}`)
    handleMessage(topic, raw)
  })

  return client
}

// ── Subscribe to all relevant topics ─────────────────────────
const subscribeToTopics = () => {
  const qos = parseInt(process.env.MQTT_QOS) || 1
  const topics = [
    'smartbin/discovery/announce',
    'smartbin/bin/+/state',
    'smartbin/bin/+/lwt',
    'smartbin/cloud/bin/+/heartbeat',
    'devices/+/data',
    'devices/+/response',
    'devices/+/status/online',
  ]
  topics.forEach(t => {
    client.subscribe(t, { qos }, (err) => {
      if (err) console.error(`❌ MQTT subscribe failed: ${t} —`, err.message)
      else     console.log(`   ✅ Subscribed: ${t} (QoS ${qos})`)
    })
  })
}

// ── Route incoming MQTT messages ─────────────────────────────
const handleMessage = async (topic, payload) => {
  try {
    // ── LWT: bin went offline ─────────────────────────────
    if (topic.includes('/lwt')) {
      const mac = extractMac(topic, 'smartbin/bin/')
      if (mac) await handleBinOffline(mac, payload)
      return
    }

    // ── Online retained message ───────────────────────────
    if (topic.includes('/status/online')) {
      const mac = extractMacDevices(topic, '/status/online')
      if (mac && payload === 'online') await handleBinOnline(mac)
      return
    }

    // ── Parse JSON for all other messages ─────────────────
    let data
    try {
      data = JSON.parse(payload)
      console.log(`   ✅ JSON parsed — keys: ${Object.keys(data).join(', ')}`)
    } catch {
      console.warn(`⚠️  MQTT non-JSON on ${topic}: ${payload}`)
      return
    }

    // ── Discovery announce ────────────────────────────────
    if (topic === 'smartbin/discovery/announce') {
      await handleDiscovery(data)
      return
    }

    // ── Bin state ─────────────────────────────────────────
    if (topic.startsWith('smartbin/bin/') && topic.endsWith('/state')) {
      const mac = extractMac(topic, 'smartbin/bin/', '/state')
      if (mac) await handleBinState(mac, data)
      return
    }

    // ── Heartbeat ─────────────────────────────────────────
    if (topic.startsWith('smartbin/cloud/bin/') && topic.endsWith('/heartbeat')) {
      const mac = extractMac(topic, 'smartbin/cloud/bin/', '/heartbeat')
      if (mac) await handleHeartbeat(mac, data)
      return
    }

    // ── Device data (every 10s) ───────────────────────────
    if (topic.startsWith('devices/') && topic.endsWith('/data')) {
      const mac = extractMacDevices(topic, '/data')
      if (mac) await handleDeviceData(mac, data)
      return
    }

    // ── Device command response ───────────────────────────
    if (topic.startsWith('devices/') && topic.endsWith('/response')) {
      const mac = extractMacDevices(topic, '/response')
      if (mac) await handleCommandResponse(mac, data)
      return
    }

  } catch (err) {
    console.error(`❌ MQTT handler error [${topic}]:`, err.message)
  }
}

// ─────────────────────────────────────────────────────────────
//  HANDLERS
// ─────────────────────────────────────────────────────────────

// smartbin/discovery/announce
// { id, lat, lon, fill, capacity, status, timestamp }
const handleDiscovery = async (data) => {
  // Expected fields: id (mac or clientId), deviceId (optional), clientId (optional), lat, lon, fill, capacity, status, timestamp
  const { id: macOrId, deviceId, clientId: payloadClientId, lat, lon, fill, capacity, status, timestamp } = data
  const mac = macOrId
  if (!macOrId) return

  // Determine the primary identifier for lookup: prefer explicit clientId, then MAC, then deviceId
  const primaryId = payloadClientId || macOrId

  // ── Serialize per-identifier to prevent simultaneous registration races ──
  // Use the primary identifier as lock key to avoid duplicate registrations for the same bin
  if (_registrationLocks.has(primaryId)) {
    await _registrationLocks.get(primaryId)
  }

  let resolveLock
  const lockPromise = new Promise(resolve => { resolveLock = resolve })
  _registrationLocks.set(primaryId, lockPromise)

  try {
    let bin = await findBinByIdentifier(mac)
    let isNewBin = false

    if (!bin) {
      isNewBin = true
      const isClientId = mac.toLowerCase().startsWith('smartbin_')
      const realMac    = isClientId ? mac.substring(9).replace(/^_/, '').toLowerCase() : mac.toLowerCase()

      // ── Atomic upsert: avoids duplicate-key race on concurrent saves ──
      // Count active bins to generate a sequential name/ID,
      // but fall back gracefully if the generated binId is taken.
      let binId, name
      let attempt = 0
      while (true) {
        attempt++
        const count = await SmartBin.countDocuments()
        const seq   = count + attempt
        binId = `BIN${String(seq).padStart(3, '0')}`
        name  = `Bin ${seq}`
        // Check if this binId is already taken by a concurrent registration
        const taken = await SmartBin.findOne({ binId })
        if (!taken) break
        if (attempt > 20) {
          // Last resort: use a timestamp-based id
          binId = `BIN${Date.now()}`
          name  = `Bin (${mac})`
          break
        }
      }

      const newBinData = {
        binId,
        mac:      realMac,
        clientId: isClientId ? mac : undefined,
        name,
        location: {
          latitude:  lat  ?? -6.2175,
          longitude: lon  ?? 35.8150,
          address:   `Auto-discovered (${mac})`
        },
        capacity: capacity || 100,
        isOnline: true,
        sensorStatus: 'online',
        syncStatus:   'synced',
        lastMqttSeen: new Date(),
      }

      try {
        bin = await SmartBin.create(newBinData)
        console.log(`🆕 MQTT: Auto-discovered bin ${mac} → ${bin.binId} ("${bin.name}")`)
      } catch (createErr) {
        if (createErr.code === 11000) {
          // Duplicate key — another process registered this bin just now; find it
          console.warn(`⚠️  MQTT: Duplicate key on auto-register for ${mac}, finding existing record…`)
          bin = await findBinByIdentifier(mac)
          if (!bin) {
            // Give Mongo a moment then retry lookup
            await new Promise(r => setTimeout(r, 200))
            bin = await findBinByIdentifier(mac)
          }
          if (!bin) {
            console.error(`❌ MQTT: Could not find or create bin for ${mac} — skipping`)
            return
          }
          isNewBin = false
        } else {
          throw createErr
        }
      }
    }

    const prev = bin.fillLevel
    // Update core fields
    bin.fillLevel      = typeof fill === 'number' ? fill : bin.fillLevel
    bin.location.latitude  = lat  ?? bin.location.latitude
    bin.location.longitude = lon  ?? bin.location.longitude
    bin.mqttStatus         = status || bin.mqttStatus
    bin.isOnline           = true
    bin.sensorStatus       = 'online'
    bin.lastMqttSeen       = new Date()
    bin.syncStatus         = 'synced'
    bin.capacity           = capacity || bin.capacity
    // Persist optional identifiers from payload
    if (deviceId) bin.binId = deviceId.toUpperCase()
    if (payloadClientId) bin.clientId = payloadClientId
    // Ensure the binId and clientId are unique – rely on Mongo unique indexes

    bin.history.push({ fillLevel: bin.fillLevel, latitude: lat, longitude: lon, source: 'mqtt', timestamp: new Date() })

    try {
      await bin.save()
    } catch (saveErr) {
      if (saveErr.code === 11000) {
        console.warn(`⚠️  MQTT: Duplicate key on save for ${mac} (clientId conflict) — skipping save`)
      } else {
        throw saveErr
      }
    }

    // Push to dashboard via Socket.IO
    // If new bin, emit a special event so the frontend can add it without refreshing
    const payload = buildBinPayload(bin)
    emitBinUpdate(payload)
    if (isNewBin) {
      // Also emit 'new_bin' so the frontend can append it to the bins list
      const { getIO } = require('../socket/socketManager')
      getIO()?.emit('new_bin', payload)
    }

    await triggerBinAlerts(bin, prev)

    // GPS location validation (non-blocking)
    const gpsKey = bin.clientId || bin.mac
    if (lat != null && lon != null) getLocationService().processGPSUpdate(gpsKey, lat, lon).catch(() => {})

  } finally {
    // Always release the per-MAC lock
    _registrationLocks.delete(primaryId)
    resolveLock()
  }
}

// smartbin/bin/<mac>/state
// { fill, capacity, lat, lon, timestamp }
const handleBinState = async (mac, data) => {
  const bin = await findBinByIdentifier(mac)
  if (!bin) return

  const prev = bin.fillLevel
  if (data.fill     !== undefined) bin.fillLevel           = data.fill
  if (data.lat      !== undefined) bin.location.latitude   = data.lat
  if (data.lon      !== undefined) bin.location.longitude  = data.lon
  if (data.capacity !== undefined) bin.capacity            = data.capacity
  bin.lastMqttSeen = new Date()
  bin.isOnline     = true
  bin.sensorStatus = 'online'
  bin.syncStatus   = 'synced'

  bin.history.push({ fillLevel: bin.fillLevel, latitude: data.lat, longitude: data.lon, source: 'mqtt', timestamp: new Date() })
  await bin.save()
  emitBinUpdate(buildBinPayload(bin))
  await triggerBinAlerts(bin, prev)
  // GPS validation (non-blocking)
  const gpsKey = bin.clientId || bin.mac
  if (data.lat != null && data.lon != null) getLocationService().processGPSUpdate(gpsKey, data.lat, data.lon).catch(() => {})
}

// smartbin/cloud/bin/<mac>/heartbeat
// { fill, lat, lon, timestamp }
const handleHeartbeat = async (mac, data) => {
  const bin = await findBinByIdentifier(mac)
  if (!bin) return

  bin.fillLevel             = data.fill ?? 0
  bin.location.latitude      = data.lat ?? bin.location.latitude
  bin.location.longitude     = data.lon ?? bin.location.longitude
  bin.lastHeartbeat         = new Date()
  bin.lastMqttSeen          = new Date()
  bin.isOnline              = true
  bin.sensorStatus          = 'online'
  bin.syncStatus            = 'synced'

  await bin.save()
  emitBinUpdate(buildBinPayload(bin))
  // GPS validation (non-blocking)
  const gpsKey = bin.clientId || bin.mac
  if (data.lat != null && data.lon != null) getLocationService().processGPSUpdate(gpsKey, data.lat, data.lon).catch(() => {})
}

// devices/<mac>/data  (every 10 seconds)
// ─────────────────────────────────────────────────────────────
// Field alias normalization — ESP32 firmware may use different names:
//   fill / fillLevel / level / fill_level
//   lat  / latitude
//   lon  / longitude / lng
//   alt  / altitude
//   id   / deviceId / device_id
//   clientId / client_id
//   timestamp / ts / time
// ─────────────────────────────────────────────────────────────
const normalizeDevicePayload = (mac, data) => {
  // Resolve fill level — try every known alias
  const fill =
    data.fill       ?? data.fillLevel  ?? data.fill_level ??
    data.level      ?? data.distance   ?? undefined

  // Resolve GPS coordinates
  const lat = data.lat ?? data.latitude  ?? undefined
  const lon = data.lon ?? data.longitude ?? data.lng ?? undefined
  const alt = data.alt ?? data.altitude  ?? undefined

  // Resolve device identifier (used to find the bin in DB)
  const deviceId =
    data.deviceId   ?? data.device_id  ??
    data.binId      ?? data.id         ?? mac

  // Resolve MQTT client ID
  const clientId  = data.clientId ?? data.client_id ?? undefined

  // Resolve timestamp
  const timestamp = data.timestamp ?? data.ts ?? data.time ?? new Date().toISOString()

  console.log(`   🔍 Normalized payload — fill:${fill} lat:${lat} lon:${lon} alt:${alt} deviceId:${deviceId} clientId:${clientId}`)

  return { fill, lat, lon, alt, deviceId, clientId, timestamp }
}

const handleDeviceData = async (mac, data) => {
  console.log(`🗂️  handleDeviceData — topic MAC: ${mac}`)

  // ── Normalize all field aliases ───────────────────────────
  const { fill, lat, lon, alt, deviceId, clientId, timestamp } = normalizeDevicePayload(mac, data)

  // ── Attempt to find the bin using multiple identifiers ────
  // Search order: MAC from topic, deviceId from payload, clientId from payload
  let bin = await findBinByIdentifier(mac)

  if (!bin && deviceId && deviceId !== mac) {
    console.log(`   🔎 MAC lookup failed, trying deviceId: ${deviceId}`)
    bin = await findBinByIdentifier(deviceId)
  }

  if (!bin && clientId) {
    console.log(`   🔎 deviceId lookup failed, trying clientId: ${clientId}`)
    bin = await SmartBin.findOne({ clientId })
  }

  // ── Auto-register unknown device ──────────────────────────
  // If the bin still isn't found, auto-create it so no data is lost.
  // This mirrors handleDiscovery but uses simpler logic for data-only messages.
  if (!bin) {
    console.log(`⚠️  No bin found for MAC=${mac} deviceId=${deviceId} — auto-registering…`)
    const primaryId = clientId || deviceId || mac

    // Serialize per-device to prevent race conditions
    if (_registrationLocks.has(primaryId)) {
      await _registrationLocks.get(primaryId)
      // After lock resolves, try lookup again
      bin = await findBinByIdentifier(primaryId)
    }

    if (!bin) {
      let resolveLock
      const lockPromise = new Promise(resolve => { resolveLock = resolve })
      _registrationLocks.set(primaryId, lockPromise)

      try {
        let binId, name, attempt = 0
        while (true) {
          attempt++
          const count = await SmartBin.countDocuments()
          const seq   = count + attempt
          binId = `BIN${String(seq).padStart(3, '0')}`
          name  = `Bin ${seq}`
          const taken = await SmartBin.findOne({ binId })
          if (!taken) break
          if (attempt > 20) { binId = `BIN${Date.now()}`; name = `Bin (${mac})`; break }
        }

        const macLower = mac.toLowerCase()
        const newBinData = {
          binId,
          mac:      macLower,
          clientId: clientId || undefined,
          name,
          location: {
            latitude:  lat  ?? -6.2175,
            longitude: lon  ?? 35.8150,
            address:   `Auto-registered from data topic (${mac})`,
          },
          fillLevel:    fill ?? 0,
          capacity:     100,
          isOnline:     true,
          sensorStatus: 'online',
          syncStatus:   'synced',
          lastMqttSeen: new Date(),
        }

        try {
          bin = await SmartBin.create(newBinData)
          console.log(`🆕 Auto-registered new bin: ${mac} → ${bin.binId} ("${bin.name}")`)

          // Emit 'new_bin' so dashboard adds a new card immediately
          const { getIO } = require('../socket/socketManager')
          getIO()?.emit('new_bin', buildBinPayload(bin))
        } catch (createErr) {
          if (createErr.code === 11000) {
            console.warn(`⚠️  Duplicate key on auto-register for ${mac}, finding existing…`)
            await new Promise(r => setTimeout(r, 200))
            bin = await findBinByIdentifier(mac)
            if (!bin) { console.error(`❌ Cannot find or create bin for ${mac} — dropping`); return }
          } else {
            throw createErr
          }
        }
      } finally {
        _registrationLocks.delete(primaryId)
        resolveLock()
      }
    }
  }

  if (!bin) {
    console.error(`❌ handleDeviceData: bin not found and auto-registration failed for MAC=${mac}`)
    return
  }

  console.log(`   ✅ Bin matched: ${bin.binId} ("${bin.name}")`)

  // ── Update bin fields ──────────────────────────────────────
  const prev = bin.fillLevel

  if (fill    !== undefined) bin.fillLevel          = Math.min(100, Math.max(0, fill))
  if (lat     !== undefined) bin.location.latitude  = lat
  if (lon     !== undefined) bin.location.longitude = lon
  if (alt     !== undefined) bin.location.altitude  = alt
  if (clientId)              bin.clientId           = clientId

  bin.lastMqttSeen = new Date()
  bin.isOnline     = true
  bin.sensorStatus = 'online'
  bin.syncStatus   = 'synced'

  bin.history.push({
    fillLevel:  bin.fillLevel,
    latitude:   lat,
    longitude:  lon,
    altitude:   alt,
    source:     'mqtt',
    timestamp:  new Date(timestamp),
  })

  console.log(`   💾 Saving DB update — fillLevel: ${bin.fillLevel}%`)
  await bin.save()
  console.log(`   ✅ DB saved — ${bin.binId}`)

  const payload = buildBinPayload(bin)
  console.log(`   📡 Emitting bin_update to dashboard — binId: ${payload.binId}`)
  emitBinUpdate(payload)

  await triggerBinAlerts(bin, prev)

  // GPS validation (non-blocking)
  const gpsKey = bin.clientId || bin.mac
  if (lat != null && lon != null) {
    getLocationService().processGPSUpdate(gpsKey, lat, lon).catch(() => {})
  }
}

// smartbin/bin/<mac>/lwt  → "OFFLINE"
const handleBinOffline = async (mac, payload) => {
  if (payload !== 'OFFLINE') return
  const bin = await findBinByIdentifier(mac)
  if (!bin) return
  bin.isOnline = false
  bin.sensorStatus = 'offline'
  bin.mqttStatus = 'OFFLINE'
  bin.syncStatus = 'disconnected'
  bin.lastMqttSeen = new Date()
  await bin.save()
  console.log(`📴 Bin offline via LWT: ${mac} (${bin.binId})`)
  emitBinUpdate({ ...buildBinPayload(bin), isOnline: false, sensorStatus: 'offline' })

  const { createNotification } = require('../services/notificationService')
  await createNotification({
    title:    `Bin Offline — ${bin.name}`,
    message:  `${bin.name} (${bin.binId}) has gone offline. Check MQTT connection.`,
    type:     'sensor_fault', severity: 'high',
    bin:      bin._id, binId: bin.binId, mac: bin.mac,
    source:   'mqtt',
  })

  // Auto SMS — MQTT lost
  const { sendSMS, SMS_TEMPLATES } = require('../services/smsService')
  const Collector = require('../models/Collector')
  let collector = null
  if (bin.assignedCollector) {
    collector = await Collector.findById(bin.assignedCollector)
  }
  if (!collector || collector.status !== 'active') {
    collector = await Collector.findOne({ name: /evaline/i })
  }
  if (collector) {
    await sendSMS(collector.phone, SMS_TEMPLATES.MQTT_LOST(bin.name), {
      collectorName: collector.name, assignedBin: bin.binId, messageType: 'mqtt_lost',
      relatedBin: bin._id, relatedCollector: collector._id,
      triggeredBy: 'auto', triggeredByUser: 'System',
    })
  }
}

// devices/<mac>/status/online  → "online" (retained)
const handleBinOnline = async (mac) => {
  const bin = await findBinByIdentifier(mac)
  if (!bin) return
  bin.isOnline = true
  bin.sensorStatus = 'online'
  bin.mqttStatus = 'AVAILABLE'
  bin.syncStatus = 'synced'
  bin.lastMqttSeen = new Date()
  await bin.save()
  console.log(`🟢 Bin online: ${mac}`)
  emitBinUpdate(buildBinPayload(bin))
}

// devices/<mac>/response  → command acknowledgement
const handleCommandResponse = async (mac, data) => {
  const bin = await findBinByIdentifier(mac)
  const name = bin?.name || mac
  console.log(`📬 Command response from ${name}:`, data)
  // Emit to dashboard
  emitSystemAlert({
    type:    'command_response',
    mac:     bin?.mac || mac,
    binId:   bin?.binId,
    binName: name,
    response: data,
    timestamp: new Date(),
  })
}

// ─────────────────────────────────────────────────────────────
//  PUBLISH COMMANDS  (web → bin via devices/<mac>/cmd)
// ─────────────────────────────────────────────────────────────
const sendCommand = (mac, action, params = {}) => {
  if (!client || !isConnected) {
    console.warn('⚠️  MQTT not connected — cannot send command')
    return false
  }
  const topic   = `devices/${mac}/cmd`
  const payload = JSON.stringify({ action, ...params })
  client.publish(topic, payload, { qos: 1, retain: false })
  console.log(`📤 MQTT CMD → ${topic}:`, payload)
  return true
}

const openLid      = (mac)                  => sendCommand(mac, 'open_lid')
const closeLid     = (mac)                  => sendCommand(mac, 'close_lid')
const lockBin      = (mac)                  => sendCommand(mac, 'lock_bin')
const unlockBin    = (mac)                  => sendCommand(mac, 'unlock_bin')
const rebootBin    = (mac)                  => sendCommand(mac, 'reboot')
const addLocation  = (mac, name, lat, lon)  => sendCommand(mac, 'add_location',    { name, lat, lon })
const removeLocation=(mac, name)            => sendCommand(mac, 'remove_location', { name })
const updateLocation=(mac, name, lat, lon)  => sendCommand(mac, 'update_location', { name, lat, lon })
const listLocations= (mac)                  => sendCommand(mac, 'list_locations')
const updateConfig = (mac, params)          => sendCommand(mac, 'update_config',   { params })

// ─────────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────────
// BUG FIX: use slice() + indexOf() instead of String.replace() which only
// removes the first occurrence and can corrupt MACs containing the prefix chars.
const extractMac = (topic, prefix, suffix = '') => {
  let s = topic
  // Remove prefix from the start
  if (s.startsWith(prefix)) s = s.slice(prefix.length)
  // Remove suffix from the end
  if (suffix && s.endsWith(suffix)) s = s.slice(0, s.length - suffix.length)
  return s || null
}
const extractMacDevices = (topic, suffix) => {
  const parts = topic.split('/')  // devices/<mac>/<rest>
  return parts[1] || null
}

const buildBinPayload = (bin) => ({
  binId:                bin.binId,
  mac:                  bin.mac,
  clientId:             bin.clientId,
  name:                 bin.name,
  fillLevel:            bin.fillLevel,
  binStatus:            bin.binStatus,
  mqttStatus:           bin.mqttStatus,
  temperature:          bin.temperature,
  gasLevel:             bin.gasLevel,
  gasAlert:             bin.gasAlert,
  battery:              bin.battery,
  batteryAlert:         bin.batteryAlert,
  sensorStatus:         bin.sensorStatus,
  syncStatus:           bin.syncStatus,
  isOnline:             bin.isOnline,
  lastUpdated:          bin.lastUpdated,
  lastMqttSeen:         bin.lastMqttSeen,
  location:             bin.location,
  capacity:             bin.capacity,
  // Location validation
  locationStatus:       bin.locationStatus,
  detectedLocationName: bin.detectedLocationName,
  detectedLocationCode: bin.detectedLocationCode,
  locationDistanceM:    bin.locationDistanceM,
  locationCheckedAt:    bin.locationCheckedAt,
})

const getClient      = () => client
const getMqttStatus  = () => ({ connected: isConnected, broker: process.env.MQTT_BROKER_URL })

module.exports = {
  connectMQTT, getClient, getMqttStatus, sendCommand,
  openLid, closeLid, lockBin, unlockBin, rebootBin,
  addLocation, removeLocation, updateLocation, listLocations, updateConfig,
  buildBinPayload, findBinByIdentifier,
}
