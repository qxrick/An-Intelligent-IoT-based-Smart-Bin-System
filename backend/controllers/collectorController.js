const Collector = require('../models/Collector'), SmartBin = require('../models/SmartBin')

exports.getAllCollectors = async (req, res, next) => {
  try {
    const { status, area } = req.query
    const filter = {}
    if (status) filter.status = status
    if (area)   filter.assignedArea = new RegExp(area,'i')
    const cols = await Collector.find(filter).populate('assignedBins','binId name binStatus fillLevel location').sort({ name:1 })
    res.json({ success:true, count:cols.length, data:cols })
  } catch(err) { next(err) }
}
exports.getCollector = async (req, res, next) => {
  try {
    const c = await Collector.findById(req.params.id).populate('assignedBins','binId name binStatus fillLevel location')
    if (!c) return res.status(404).json({ success:false, message:'Collector not found' })
    res.json({ success:true, data:c })
  } catch(err) { next(err) }
}
exports.createCollector = async (req, res, next) => {
  try { res.status(201).json({ success:true, data: await Collector.create(req.body) }) } catch(err) { next(err) }
}
exports.updateCollector = async (req, res, next) => {
  try {
    const c = await Collector.findByIdAndUpdate(req.params.id, req.body, { new:true, runValidators:true }).populate('assignedBins','binId name binStatus fillLevel')
    if (!c) return res.status(404).json({ success:false, message:'Collector not found' })
    res.json({ success:true, data:c })
  } catch(err) { next(err) }
}
exports.deleteCollector = async (req, res, next) => {
  try {
    if (!await Collector.findByIdAndDelete(req.params.id)) return res.status(404).json({ success:false, message:'Collector not found' })
    res.json({ success:true, message:'Collector removed' })
  } catch(err) { next(err) }
}
exports.assignBins = async (req, res, next) => {
  try {
    const { binIds } = req.body
    const c = await Collector.findByIdAndUpdate(req.params.id, { assignedBins:binIds }, { new:true }).populate('assignedBins','binId name binStatus fillLevel')
    await SmartBin.updateMany({ _id:{ $in:binIds } }, { assignedCollector:c._id })
    res.json({ success:true, data:c })
  } catch(err) { next(err) }
}
exports.updateStatus = async (req, res, next) => {
  try {
    const update = {}
    if (req.body.status   !== undefined) update.status   = req.body.status
    if (req.body.isOnline !== undefined) { update.isOnline = req.body.isOnline; update.lastSeen = new Date() }
    const c = await Collector.findByIdAndUpdate(req.params.id, update, { new:true })
    if (!c) return res.status(404).json({ success:false, message:'Collector not found' })
    const { getIO } = require('../socket/socketManager')
    getIO()?.emit('collector_status_update', { collectorId:c._id, isOnline:c.isOnline })
    res.json({ success:true, data:c })
  } catch(err) { next(err) }
}
