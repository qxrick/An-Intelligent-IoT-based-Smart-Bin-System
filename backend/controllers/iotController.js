// HTTP IoT endpoint — fallback when ESP32 uses HTTP instead of MQTT
// Also handles the discovery data from MQTT contract section 3.1
const SmartBin = require('../models/SmartBin')
const { emitBinUpdate } = require('../socket/socketManager')
const { triggerBinAlerts } = require('../services/notificationService')

// @POST /api/iot/bin-data
// Accepts both old format { binId, fillLevel, temperature, gasLevel, battery }
// AND MQTT announcement format { id(mac), lat, lon, fill, capacity, status }
exports.receiveBinData = async (req, res, next) => {
  try {
    const body = req.body

    // Handle UDOM expected format: { binId, fillLevel, status, mqttConnected, lastSeen }
    if (body.fillLevel !== undefined && body.binId && body.status !== undefined) {
      const bin = await SmartBin.findOne({ binId: body.binId.toUpperCase() })
      if (!bin) return res.status(404).json({ success:false, message:`Bin ${body.binId} not found` })
      const prev = bin.fillLevel
      bin.fillLevel    = Math.min(100, Math.max(0, body.fillLevel))
      bin.isOnline     = body.mqttConnected !== false
      bin.sensorStatus = bin.isOnline ? 'online' : 'offline'
      bin.syncStatus   = 'synced'
      bin.lastUpdated  = new Date()
      bin.history.push({
        fillLevel: bin.fillLevel,
        latitude:  body.latitude,
        longitude: body.longitude,
        source:    'http',
        timestamp: new Date()
      })
      await bin.save()

      const { emitBinUpdate } = require('../socket/socketManager')
      emitBinUpdate({
        binId: bin.binId, mac: bin.mac, name: bin.name, fillLevel: bin.fillLevel,
        binStatus: bin.binStatus, mqttStatus: bin.mqttStatus, isOnline: bin.isOnline,
        sensorStatus: bin.sensorStatus, syncStatus: bin.syncStatus, lastUpdated: bin.lastUpdated,
        location: bin.location, locationStatus: bin.locationStatus,
        detectedLocationName: bin.detectedLocationName, locationDistanceM: bin.locationDistanceM
      })
      await triggerBinAlerts(bin, prev)

      // Trigger automatic GPS location validation if coordinates are present
      if (body.latitude != null && body.longitude != null) {
        const { processGPSUpdate } = require('../services/locationService')
        await processGPSUpdate(bin.binId, body.latitude, body.longitude).catch(() => {})
      }

      return res.json({ success:true, message:'UDOM data stored', data:{ binId:bin.binId, binStatus:bin.binStatus } })
    }

    // Detect MQTT-format vs HTTP-format
    const isMqttFormat = body.id && !body.binId
    const mac      = isMqttFormat ? body.id      : body.mac
    const binId    = body.binId?.toUpperCase()
    const fill     = isMqttFormat ? body.fill     : body.fillLevel
    const lat      = isMqttFormat ? body.lat      : body.latitude
    const lon      = isMqttFormat ? body.lon      : body.longitude
    const capacity = body.capacity

    if (!binId && !mac) return res.status(400).json({ success:false, message:'binId or mac required' })

    let bin = await SmartBin.findOne({ $or: [binId ? { binId } : null, mac ? { mac } : null].filter(Boolean) })
    if (!bin) {
      if (!isMqttFormat) return res.status(404).json({ success:false, message:`Bin not found` })
      // Auto-create from MQTT discovery via HTTP
      const count = await SmartBin.countDocuments()
      bin = new SmartBin({ binId:`BIN${String(count+1).padStart(3,'0')}`, mac, name:`Bin ${count+1}`, location:{ latitude:lat, longitude:lon, address:`GPS: ${lat},${lon}` } })
    }

    const previousFill = bin.fillLevel
    if (fill          !== undefined) bin.fillLevel          = Math.min(100, Math.max(0, fill))
    if (body.temperature!==undefined) bin.temperature       = body.temperature
    if (body.gasLevel  !== undefined) bin.gasLevel          = Math.min(100, Math.max(0, body.gasLevel))
    if (body.battery   !== undefined) bin.battery           = Math.min(100, Math.max(0, body.battery))
    if (lat            !== undefined) bin.location.latitude = lat
    if (lon            !== undefined) bin.location.longitude= lon
    if (capacity       !== undefined) bin.capacity          = capacity
    if (mac && !bin.mac) bin.mac = mac

    bin.sensorStatus = 'online'
    bin.isOnline     = true
    bin.lastUpdated  = new Date()
    bin.history.push({ fillLevel:bin.fillLevel, temperature:bin.temperature, gasLevel:bin.gasLevel, battery:bin.battery, latitude:lat, longitude:lon, source:'http', timestamp:new Date() })
    await bin.save()

    emitBinUpdate({
      binId:bin.binId, mac:bin.mac, name:bin.name, fillLevel:bin.fillLevel, binStatus:bin.binStatus,
      mqttStatus:bin.mqttStatus, temperature:bin.temperature, gasLevel:bin.gasLevel, gasAlert:bin.gasAlert,
      battery:bin.battery, batteryAlert:bin.batteryAlert, sensorStatus:bin.sensorStatus, isOnline:bin.isOnline,
      lastUpdated:bin.lastUpdated, location:bin.location, capacity:bin.capacity,
      locationStatus:bin.locationStatus, detectedLocationName:bin.detectedLocationName, locationDistanceM:bin.locationDistanceM
    })
    await triggerBinAlerts(bin, previousFill)

    // Trigger automatic GPS location validation if coordinates are present
    if (lat != null && lon != null) {
      const { processGPSUpdate } = require('../services/locationService')
      await processGPSUpdate(bin.binId || bin.mac, lat, lon).catch(() => {})
    }

    res.json({ success:true, message:'Data stored', data:{ binId:bin.binId, mac:bin.mac, binStatus:bin.binStatus, gasAlert:bin.gasAlert, batteryAlert:bin.batteryAlert } })
  } catch(err) { next(err) }
}

exports.getIotStatus = async (req, res) => {
  const bins = await SmartBin.find({}, 'binId mac name binStatus mqttStatus sensorStatus isOnline lastUpdated fillLevel battery').lean()
  res.json({ success:true, serverTime:new Date().toISOString(), activeBins:bins.filter(b=>b.isOnline).length, totalBins:bins.length, bins })
}

exports.reportSensorFault = async (req, res, next) => {
  try {
    const { binId, mac, faultType } = req.body
    const bin = await SmartBin.findOneAndUpdate(
      { $or:[binId?{ binId:binId.toUpperCase() }:null, mac?{ mac }:null].filter(Boolean) },
      { sensorStatus:'fault', lastUpdated:new Date() }, { new:true }
    )
    if (!bin) return res.status(404).json({ success:false, message:'Bin not found' })
    const { createNotification } = require('../services/notificationService')
    await createNotification({ title:`Sensor Fault — ${bin.name}`, message:`Sensor fault: ${faultType||'unknown'} on ${bin.name}`, type:'sensor_fault', severity:'high', bin:bin._id, binId:bin.binId, mac:bin.mac })
    emitBinUpdate({ binId:bin.binId, mac:bin.mac, sensorStatus:'fault' })
    res.json({ success:true, message:'Fault recorded', data:bin })
  } catch(err) { next(err) }
}
