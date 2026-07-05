// ═══════════════════════════════════════════════════════════════
//  MQTT Command Controller
//  Lets the admin dashboard send commands to physical bins
//  via MQTT: open lid, lock, reboot, manage locations, etc.
// ═══════════════════════════════════════════════════════════════
const SmartBin = require('../models/SmartBin')
const mqtt     = require('../mqtt/mqttManager')

// Helper: resolve bin to MAC address
const resolveMac = async (identifier) => {
  const bin = await SmartBin.findOne({
    $or: [
      { binId: identifier.toUpperCase() },
      { mac: identifier.toLowerCase() },
      { clientId: identifier }
    ]
  })
  if (!bin)     throw new Error('Bin not found')
  const target = bin.clientId || bin.mac
  if (!target) throw new Error('Bin has no MAC address or Client ID — MQTT not yet registered')
  return { bin, mac: target }
}

// @GET /api/mqtt/status
exports.getMqttStatus = (req, res) => {
  res.json({ success:true, data: mqtt.getMqttStatus() })
}

// @GET /api/mqtt/bins
// All bins visible from MQTT perspective (map data)
exports.getMqttBins = async (req, res, next) => {
  try {
    const bins = await SmartBin.find({ mac: { $exists:true, $ne:'' } }, 'binId mac name fillLevel mqttStatus binStatus isOnline location capacity lastMqttSeen lastHeartbeat')
    res.json({ success:true, count:bins.length, data:bins })
  } catch(err) { next(err) }
}

// @POST /api/mqtt/cmd/:binIdentifier/open-lid
exports.openLid = async (req, res, next) => {
  try {
    const { bin, mac } = await resolveMac(req.params.binIdentifier)
    const sent = mqtt.openLid(mac)
    res.json({ success:true, message: sent ? `open_lid sent to ${bin.name}` : 'MQTT not connected', mac, binId:bin.binId })
  } catch(err) { next(err) }
}

// @POST /api/mqtt/cmd/:binIdentifier/close-lid
exports.closeLid = async (req, res, next) => {
  try {
    const { bin, mac } = await resolveMac(req.params.binIdentifier)
    const sent = mqtt.closeLid(mac)
    res.json({ success:true, message: sent ? `close_lid sent to ${bin.name}` : 'MQTT not connected', mac, binId:bin.binId })
  } catch(err) { next(err) }
}

// @POST /api/mqtt/cmd/:binIdentifier/lock
exports.lockBin = async (req, res, next) => {
  try {
    const { bin, mac } = await resolveMac(req.params.binIdentifier)
    mqtt.lockBin(mac)
    res.json({ success:true, message:`lock_bin sent to ${bin.name}`, mac })
  } catch(err) { next(err) }
}

// @POST /api/mqtt/cmd/:binIdentifier/unlock
exports.unlockBin = async (req, res, next) => {
  try {
    const { bin, mac } = await resolveMac(req.params.binIdentifier)
    mqtt.unlockBin(mac)
    res.json({ success:true, message:`unlock_bin sent to ${bin.name}`, mac })
  } catch(err) { next(err) }
}

// @POST /api/mqtt/cmd/:binIdentifier/reboot
exports.rebootBin = async (req, res, next) => {
  try {
    const { bin, mac } = await resolveMac(req.params.binIdentifier)
    mqtt.rebootBin(mac)
    res.json({ success:true, message:`reboot sent to ${bin.name}`, mac })
  } catch(err) { next(err) }
}

// @POST /api/mqtt/cmd/:binIdentifier/location
// Body: { action:'add'|'remove'|'update'|'list', name, lat, lon }
exports.manageLocation = async (req, res, next) => {
  try {
    const { bin, mac } = await resolveMac(req.params.binIdentifier)
    const { action, name, lat, lon } = req.body
    let sent = false
    switch(action) {
      case 'add':    sent = mqtt.addLocation(mac, name, lat, lon);  break
      case 'remove': sent = mqtt.removeLocation(mac, name);          break
      case 'update': sent = mqtt.updateLocation(mac, name, lat, lon);break
      case 'list':   sent = mqtt.listLocations(mac);                 break
      default: return res.status(400).json({ success:false, message:`Unknown action: ${action}` })
    }

    // Persist add/remove to DB also
    if (action === 'add' || action === 'update') {
      const existing = bin.namedLocations?.findIndex(l => l.name === name)
      if (existing >= 0) bin.namedLocations[existing] = { name, latitude:lat, longitude:lon }
      else bin.namedLocations = [...(bin.namedLocations||[]), { name, latitude:lat, longitude:lon }]
      await bin.save()
    } else if (action === 'remove') {
      bin.namedLocations = (bin.namedLocations||[]).filter(l => l.name !== name)
      await bin.save()
    }

    res.json({ success:true, message:`${action} location command sent to ${bin.name}`, mac, sent })
  } catch(err) { next(err) }
}

// @GET /api/mqtt/cmd/:binIdentifier/locations
exports.getLocations = async (req, res, next) => {
  try {
    const { bin } = await resolveMac(req.params.binIdentifier)
    res.json({ success:true, data: bin.namedLocations || [] })
  } catch(err) { next(err) }
}

// @POST /api/mqtt/cmd/:binIdentifier/config
// Body: { full_threshold: 90, ... }
exports.updateConfig = async (req, res, next) => {
  try {
    const { bin, mac } = await resolveMac(req.params.binIdentifier)
    mqtt.updateConfig(mac, req.body)
    res.json({ success:true, message:`update_config sent to ${bin.name}`, mac })
  } catch(err) { next(err) }
}

// @POST /api/mqtt/cmd/:binIdentifier/custom
// Body: { action, ...params }  — send any custom command
exports.sendCustomCommand = async (req, res, next) => {
  try {
    const { bin, mac } = await resolveMac(req.params.binIdentifier)
    const { action, ...params } = req.body
    if (!action) return res.status(400).json({ success:false, message:'action is required' })
    mqtt.sendCommand(mac, action, params)
    res.json({ success:true, message:`Command '${action}' sent to ${bin.name}`, mac })
  } catch(err) { next(err) }
}
