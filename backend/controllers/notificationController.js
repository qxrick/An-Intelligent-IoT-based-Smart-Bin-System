const Notification = require('../models/Notification'), { createNotification } = require('../services/notificationService')

exports.getNotifications = async (req, res, next) => {
  try {
    const { type, severity, isRead, source, limit=50 } = req.query
    const filter = {}
    if (type)     filter.type     = type
    if (severity) filter.severity = severity
    if (isRead !== undefined) filter.isRead = isRead==='true'
    if (source)   filter.source   = source
    const data = await Notification.find(filter).populate('bin','binId name location').sort({ createdAt:-1 }).limit(parseInt(limit))
    res.json({ success:true, count:data.length, data })
  } catch(err) { next(err) }
}
exports.unreadCount  = async (req, res, next) => { try { res.json({ success:true, count: await Notification.countDocuments({ isRead:false }) }) } catch(err) { next(err) } }
exports.markRead     = async (req, res, next) => { try { res.json({ success:true, data: await Notification.findByIdAndUpdate(req.params.id, { isRead:true, $push:{ readBy:{ user:req.user.id, readAt:new Date() } } }, { new:true }) }) } catch(err) { next(err) } }
exports.markAllRead  = async (req, res, next) => { try { await Notification.updateMany({ isRead:false }, { isRead:true }); res.json({ success:true, message:'All read' }) } catch(err) { next(err) } }
exports.resolve      = async (req, res, next) => { try { res.json({ success:true, data: await Notification.findByIdAndUpdate(req.params.id, { isResolved:true, resolvedAt:new Date(), resolvedBy:req.user.id }, { new:true }) }) } catch(err) { next(err) } }
exports.delete       = async (req, res, next) => { try { await Notification.findByIdAndDelete(req.params.id); res.json({ success:true, message:'Deleted' }) } catch(err) { next(err) } }
exports.createManual = async (req, res, next) => { try { res.status(201).json({ success:true, data: await createNotification(req.body) }) } catch(err) { next(err) } }
