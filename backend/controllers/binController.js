const SmartBin = require('../models/SmartBin')
const { emitBinUpdate } = require('../socket/socketManager')
const { createNotification, sendBinLockedSMS } = require('../services/notificationService')

const norm = (bin) => bin

exports.getAllBins = async (req, res, next) => {
  try {
    const bins = await SmartBin.find({ isActive:true })
      .populate('assignedCollector','name phone email status')
      .populate('lockedBy','name username')
      .sort({ binId:1 })
    res.json({ success:true, count:bins.length, data:bins })
  } catch(err) { next(err) }
}

exports.getBin = async (req, res, next) => {
  try {
    const bin = await SmartBin.findOne({ $or:[{ binId:req.params.id.toUpperCase() },{ mac:req.params.id.toLowerCase() },{ clientId:req.params.id }] })
      .populate('assignedCollector','name phone email status')
      .populate('lockedBy','name username')
    if (!bin) return res.status(404).json({ success:false, message:'Bin not found' })
    res.json({ success:true, data:bin })
  } catch(err) { next(err) }
}

exports.createBin = async (req, res, next) => {
  try { res.status(201).json({ success:true, data: await SmartBin.create(req.body) }) }
  catch(err) { next(err) }
}

exports.updateBin = async (req, res, next) => {
  try {
    const bin = await SmartBin.findOneAndUpdate(
      { $or:[{ binId:req.params.id.toUpperCase() },{ mac:req.params.id.toLowerCase() },{ clientId:req.params.id }] },
      { ...req.body, lastUpdated:new Date() }, { new:true, runValidators:true }
    )
    if (!bin) return res.status(404).json({ success:false, message:'Bin not found' })
    emitBinUpdate(bin)
    res.json({ success:true, data:bin })
  } catch(err) { next(err) }
}

exports.deleteBin = async (req, res, next) => {
  try {
    const bin = await SmartBin.findOneAndDelete({ $or:[{ binId:req.params.id.toUpperCase() },{ mac:req.params.id.toLowerCase() },{ clientId:req.params.id }] })
    if (!bin) return res.status(404).json({ success:false, message:'Bin not found' })
    res.json({ success:true, message:'Bin deleted' })
  } catch(err) { next(err) }
}

exports.getBinHistory = async (req, res, next) => {
  try {
    const bin = await SmartBin.findOne({ $or:[{ binId:req.params.id.toUpperCase() },{ mac:req.params.id.toLowerCase() },{ clientId:req.params.id }] }).select('history binId name mac')
    if (!bin) return res.status(404).json({ success:false, message:'Bin not found' })
    const history = bin.history.slice(-(parseInt(req.query.limit)||50)).reverse()
    res.json({ success:true, count:history.length, data:history })
  } catch(err) { next(err) }
}

exports.assignCollector = async (req, res, next) => {
  try {
    const bin = await SmartBin.findOneAndUpdate(
      { $or:[{ binId:req.params.id.toUpperCase() },{ mac:req.params.id.toLowerCase() },{ clientId:req.params.id }] },
      { assignedCollector:req.body.collectorId }, { new:true }
    ).populate('assignedCollector','name phone email')
    if (!bin) return res.status(404).json({ success:false, message:'Bin not found' })
    res.json({ success:true, data:bin })
  } catch(err) { next(err) }
}

exports.getMapData = async (req, res, next) => {
  try {
    const bins = await SmartBin.find({ isActive:true }, 'binId mac name fillLevel mqttStatus binStatus sensorStatus isOnline isLocked lockReason location capacity lastUpdated lastMqttSeen locationStatus detectedLocationName detectedLocationCode locationDistanceM locationCheckedAt')
    res.json({ success:true, count:bins.length, data:bins })
  } catch(err) { next(err) }
}

// ── Lock Bin ──────────────────────────────────────────────────
exports.lockBin = async (req, res, next) => {
  try {
    const { reason, customReason } = req.body
    const lockReason = reason === 'Custom Reason' ? customReason : reason
    if (!lockReason) return res.status(400).json({ success:false, message:'Lock reason is required' })

    const bin = await SmartBin.findOne({ $or:[{ binId:req.params.id.toUpperCase() },{ mac:req.params.id.toLowerCase() },{ clientId:req.params.id }] })
    if (!bin) return res.status(404).json({ success:false, message:'Bin not found' })
    if (bin.isLocked) return res.status(400).json({ success:false, message:'Bin is already locked' })

    bin.isLocked     = true
    bin.lockReason   = lockReason
    bin.lockedAt     = new Date()
    bin.lockedBy     = req.user._id
    bin.lockedByName = req.user.name || req.user.username
    bin.lockHistory.push({ reason:lockReason, lockedAt:new Date(), lockedBy:req.user.name||req.user.username, action:'locked' })
    await bin.save()

    emitBinUpdate({ binId:bin.binId, isLocked:true, lockReason, binStatus:'locked', mqttStatus:'LOCKED' })

    // Notify collectors
    await createNotification({
      title: `Bin Locked — ${bin.name}`,
      message: `${bin.name} at ${bin.location.address} has been locked. Reason: ${lockReason}`,
      type: 'maintenance', severity: 'medium',
      bin: bin._id, binId: bin.binId, source: 'system',
    })

    // Auto SMS to assigned collector
    await sendBinLockedSMS(bin, lockReason, req.user.name || req.user.username)

    res.json({ success:true, message:`${bin.name} locked successfully`, data:bin })
  } catch(err) { next(err) }
}

// ── Unlock Bin ────────────────────────────────────────────────
exports.unlockBin = async (req, res, next) => {
  try {
    const bin = await SmartBin.findOne({ $or:[{ binId:req.params.id.toUpperCase() },{ mac:req.params.id.toLowerCase() },{ clientId:req.params.id }] })
    if (!bin) return res.status(404).json({ success:false, message:'Bin not found' })
    if (!bin.isLocked) return res.status(400).json({ success:false, message:'Bin is not locked' })

    // Update last lock history entry
    const last = bin.lockHistory[bin.lockHistory.length - 1]
    if (last && !last.unlockedAt) last.unlockedAt = new Date()
    bin.lockHistory.push({ reason:'Unlocked', lockedAt:new Date(), lockedBy:req.user.name||req.user.username, action:'unlocked' })

    bin.isLocked   = false
    bin.lockReason = ''
    bin.lockedBy   = undefined
    bin.lockedByName = ''
    await bin.save()

    emitBinUpdate({ binId:bin.binId, isLocked:false, lockReason:'', binStatus:bin.binStatus, mqttStatus:bin.mqttStatus })

    await createNotification({
      title: `Bin Unlocked — ${bin.name}`,
      message: `${bin.name} at ${bin.location.address} has been unlocked and is now available.`,
      type: 'info', severity: 'low',
      bin: bin._id, binId: bin.binId, source: 'system',
    })

    res.json({ success:true, message:`${bin.name} unlocked successfully`, data:bin })
  } catch(err) { next(err) }
}
