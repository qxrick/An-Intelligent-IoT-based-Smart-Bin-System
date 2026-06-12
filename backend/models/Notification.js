const mongoose = require('mongoose')
const NotificationSchema = new mongoose.Schema({
  title:     { type: String, required: true },
  message:   { type: String, required: true },
  type:      { type: String, enum: ['bin_full','gas_alert','battery_low','sensor_fault','maintenance','info','emergency','offline','location_mismatch'], default: 'info' },
  severity:  { type: String, enum: ['low','medium','high','critical'], default: 'medium' },
  bin:       { type: mongoose.Schema.Types.ObjectId, ref: 'SmartBin' },
  binId:     String,
  mac:       String,
  recipients:[{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  isRead:    { type: Boolean, default: false },
  readBy:    [{ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, readAt: Date }],
  isResolved:{ type: Boolean, default: false },
  resolvedAt:Date,
  resolvedBy:{ type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  source:    { type: String, enum: ['mqtt','http','system'], default: 'system' },
  metadata:  mongoose.Schema.Types.Mixed,
}, { timestamps: true })
NotificationSchema.index({ createdAt: -1 })
NotificationSchema.index({ type: 1, isRead: 1 })
module.exports = mongoose.model('Notification', NotificationSchema)
