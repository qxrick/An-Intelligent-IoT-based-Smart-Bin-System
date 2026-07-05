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

const findBinByIdentifier = async (identifier) => {
  if (!identifier) return null
  const idLower = identifier.toLowerCase()
  let bin = await SmartBin.findOne({ clientId: identifier })
  if (bin) return bin
  bin = await SmartBin.findOne({ mac: idLower })
  if (bin) return bin
  if (idLower.startsWith('smartbin_')) {
    const suffix = idLower.substring(9)
    bin = await SmartBin.findOne({ mac: { $regex: new RegExp(suffix + '$', 'i') } })
    if (bin) {
      bin.clientId = identifier
      await bin.save()
      return bin
    }
  }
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

  client.on('message', (topic, payload) => {
    handleMessage(topic, payload.toString())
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
      if (err) console.error(`❌ MQTT subscribe fail: ${t}`, err.message)
      else     console.log(`   📥 Subscribed: ${t}`)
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
    try { data = JSON.parse(payload) } catch {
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
  const { id: mac, lat, lon, fill, capacity, status, timestamp } = data
  if (!mac) return

  let bin = await findBinByIdentifier(mac)
  if (!bin) {
    // Auto-register unknown bin
    const count = await SmartBin.countDocuments()
    const isClientId = mac.toLowerCase().startsWith('smartbin_')
    const realMac = isClientId ? `unknown_${mac.substring(9)}` : mac
    bin = new SmartBin({
      binId:    `BIN${String(count + 1).padStart(3, '0')}`,
      mac:      realMac,
      clientId: isClientId ? mac : undefined,
      name:     `Bin ${count + 1}`,
      location: { latitude: lat, longitude: lon, address: `Auto-discovered (${mac})` },
      capacity: capacity || 100,
      isOnline: true,
    })
    console.log(`🆕 MQTT: Auto-discovered bin ${mac} → ${bin.binId}`)
  }

  const prev = bin.fillLevel
  bin.fillLevel              = typeof fill === 'number' ? fill : bin.fillLevel
  bin.location.latitude      = lat  ?? bin.location.latitude
  bin.location.longitude     = lon  ?? bin.location.longitude
  bin.mqttStatus             = status || bin.mqttStatus
  bin.isOnline               = true
  bin.sensorStatus           = 'online'
  bin.lastMqttSeen           = new Date()
  bin.syncStatus             = 'synced'
  bin.capacity               = capacity || bin.capacity

  bin.history.push({ fillLevel: bin.fillLevel, latitude: lat, longitude: lon, source: 'mqtt', timestamp: new Date() })
  await bin.save()

  // Push to dashboard via Socket.IO
  emitBinUpdate(buildBinPayload(bin))
  await triggerBinAlerts(bin, prev)

  // GPS location validation (non-blocking)
  const gpsKey = bin.clientId || bin.mac
  if (lat != null && lon != null) getLocationService().processGPSUpdate(gpsKey, lat, lon).catch(() => {})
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
// Supports both formats:
//   { fill, lat, lon, alt }                           — MQTT contract format
//   { binId, fillLevel, status, mqttConnected, lastSeen } — UDOM expected format
const handleDeviceData = async (mac, data) => {
  // Handle UDOM format { binId, fillLevel, status, mqttConnected, lastSeen }
  if (data.fillLevel !== undefined && data.binId) {
    const bin = await SmartBin.findOne({
      $or: [
        { binId: data.binId.toUpperCase() },
        { mac: mac.toLowerCase() },
        { clientId: mac }
      ]
    })
    if (!bin) return
    const prev = bin.fillLevel
    bin.fillLevel    = Math.min(100, Math.max(0, data.fillLevel))
    bin.isOnline     = data.mqttConnected !== false
    bin.sensorStatus = bin.isOnline ? 'online' : 'offline'
    bin.syncStatus   = 'synced'
    bin.lastMqttSeen = new Date()
    bin.history.push({
      fillLevel: bin.fillLevel,
      latitude:  data.latitude,
      longitude: data.longitude,
      source:    'mqtt',
      timestamp: new Date()
    })
    await bin.save()
    emitBinUpdate(buildBinPayload(bin))
    await triggerBinAlerts(bin, prev)
    // GPS validation for UDOM format — use binId as the key
    if (data.latitude != null && data.longitude != null) {
      getLocationService().processGPSUpdate(bin.binId, data.latitude, data.longitude).catch(() => {})
    }
    return
  }
  const bin = await findBinByIdentifier(mac)
  if (!bin) return

  const prev = bin.fillLevel
  if (data.fill !== undefined) bin.fillLevel          = data.fill
  if (data.lat  !== undefined) bin.location.latitude  = data.lat
  if (data.lon  !== undefined) bin.location.longitude = data.lon
  if (data.alt  !== undefined) bin.location.altitude  = data.alt
  bin.lastMqttSeen = new Date()
  bin.isOnline     = true
  bin.sensorStatus = 'online'
  bin.syncStatus   = 'synced'

  bin.history.push({
    fillLevel:  bin.fillLevel,
    latitude:   data.lat,
    longitude:  data.lon,
    altitude:   data.alt,
    source:     'mqtt',
    timestamp:  new Date(),
  })
  await bin.save()
  emitBinUpdate(buildBinPayload(bin))
  await triggerBinAlerts(bin, prev)

  // GPS validation (non-blocking)
  const gpsKey = bin.clientId || bin.mac
  if (data.lat != null && data.lon != null) {
    getLocationService().processGPSUpdate(gpsKey, data.lat, data.lon).catch(() => {})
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
const extractMac = (topic, prefix, suffix = '') => {
  let s = topic.replace(prefix, '')
  if (suffix) s = s.replace(suffix, '')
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
  buildBinPayload,
}
