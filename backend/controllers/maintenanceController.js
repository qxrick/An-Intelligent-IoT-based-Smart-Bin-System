const Log = require('../models/MaintenanceLog'), SmartBin = require('../models/SmartBin')
const { sendMaintenanceSMS } = require('../services/notificationService')

exports.getLogs    = async (req, res, next) => {
  try {
    const { repairStatus, binId, priority, limit=50 } = req.query
    const filter = {}
    if (repairStatus) filter.repairStatus = repairStatus
    if (binId)        filter.binId        = binId.toUpperCase()
    if (priority)     filter.priority     = priority
    const data = await Log.find(filter).populate('bin','binId name location').populate('technicianId','name email').sort({ createdAt:-1 }).limit(parseInt(limit))
    res.json({ success:true, count:data.length, data })
  } catch(err) { next(err) }
}

exports.createLog  = async (req, res, next) => {
  try {
    const bin = await SmartBin.findOne({
      $or: [
        { binId: req.body.binId?.toUpperCase() },
        { mac: req.body.mac?.toLowerCase() },
        { clientId: req.body.clientId || req.body.mac }
      ].filter(x => x !== undefined && x !== null)
    })
    const log = await Log.create({ ...req.body, bin:bin?._id, binId:bin?.binId||req.body.binId, technicianId:req.user.id })

    // Auto SMS for maintenance request
    if (bin && req.body.sendSms !== false) {
      await sendMaintenanceSMS(bin, req.user?.name || req.user?.username || 'Admin')
    }

    res.status(201).json({ success:true, data:log })
  } catch(err) { next(err) }
}

exports.updateLog  = async (req, res, next) => {
  try {
    if (req.body.repairStatus==='completed') req.body.completedDate = new Date()
    const log = await Log.findByIdAndUpdate(req.params.id, req.body, { new:true, runValidators:true })
    if (!log) return res.status(404).json({ success:false, message:'Log not found' })
    res.json({ success:true, data:log })
  } catch(err) { next(err) }
}

exports.deleteLog  = async (req, res, next) => { try { await Log.findByIdAndDelete(req.params.id); res.json({ success:true, message:'Deleted' }) } catch(err) { next(err) } }

exports.getStats   = async (req, res, next) => {
  try {
    const [byStatus, byType] = await Promise.all([
      Log.aggregate([{ $group:{ _id:'$repairStatus', count:{ $sum:1 }, avgCost:{ $avg:'$cost' } } }]),
      Log.aggregate([{ $group:{ _id:'$maintenanceType', count:{ $sum:1 } } },{ $sort:{ count:-1 } }]),
    ])
    res.json({ success:true, data:{ byStatus, byType } })
  } catch(err) { next(err) }
}
