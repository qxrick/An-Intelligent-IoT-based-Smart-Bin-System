const mongoose = require('mongoose')
const MessageSchema = new mongoose.Schema({
  sender:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  recipientCollector: { type: mongoose.Schema.Types.ObjectId, ref: 'Collector' },
  subject:   { type: String, default: '' },
  body:      { type: String, required: true },
  type:      { type: String, enum: ['direct','bin_full','collect_waste','maintenance','sensor_fault','battery_low','urgent_cleaning','emergency'], default: 'direct' },
  relatedBin:{ type: mongoose.Schema.Types.ObjectId, ref: 'SmartBin' },
  isRead:    { type: Boolean, default: false },
  readAt:    Date,
  isDelivered:{ type: Boolean, default: false },
  deliveredAt:Date,
  isDeleted: { type: Boolean, default: false },
}, { timestamps: true })
MessageSchema.index({ sender: 1, recipient: 1, createdAt: -1 })
module.exports = mongoose.model('Message', MessageSchema)
