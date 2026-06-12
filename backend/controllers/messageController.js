const Message = require('../models/Message'), { emitMessage } = require('../socket/socketManager')

exports.getMessages = async (req, res, next) => {
  try {
    const { userId } = req.query
    const filter = { isDeleted:false }
    if (userId) filter.$or = [{ sender:req.user.id, recipient:userId }, { sender:userId, recipient:req.user.id }]
    const msgs = await Message.find(filter).populate('sender','name role avatar').populate('recipient','name role avatar').sort({ createdAt:1 })
    res.json({ success:true, count:msgs.length, data:msgs })
  } catch(err) { next(err) }
}
exports.sendMessage = async (req, res, next) => {
  try {
    const msg = await Message.create({ sender:req.user.id, ...req.body, isDelivered:true, deliveredAt:new Date() })
    const populated = await msg.populate([{ path:'sender', select:'name role avatar' },{ path:'recipient', select:'name role avatar' }])
    emitMessage(req.body.recipient, populated)
    res.status(201).json({ success:true, data:populated })
  } catch(err) { next(err) }
}
exports.markRead     = async (req, res, next) => { try { res.json({ success:true, data: await Message.findByIdAndUpdate(req.params.id, { isRead:true, readAt:new Date() }, { new:true }) }) } catch(err) { next(err) } }
exports.deleteMessage= async (req, res, next) => { try { await Message.findByIdAndUpdate(req.params.id, { isDeleted:true }); res.json({ success:true, message:'Deleted' }) } catch(err) { next(err) } }
exports.unreadCount  = async (req, res, next) => { try { res.json({ success:true, count: await Message.countDocuments({ recipient:req.user.id, isRead:false, isDeleted:false }) }) } catch(err) { next(err) } }
