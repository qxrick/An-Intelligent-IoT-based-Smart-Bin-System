const mongoose = require('mongoose')

const SmsLogSchema = new mongoose.Schema({
  collectorName:  { type: String, required: true },
  phoneNumber:    { type: String, required: true },
  assignedBin:    { type: String, default: '' },
  message:        { type: String, required: true },
  messageType:    {
    type: String,
    enum: ['bin_full','bin_locked','mqtt_lost','sync_failure','maintenance','collect_waste',
           'device_offline','inspection','custom'],
    default: 'custom',
  },
  status:         { type: String, enum: ['sent','failed','pending'], default: 'pending' },
  gatewayResponse:{ type: String, default: '' },
  sentAt:         { type: Date },
  triggeredBy:    { type: String, enum: ['auto','manual'], default: 'auto' },
  triggeredByUser:{ type: String, default: 'System' },
  relatedBin:     { type: mongoose.Schema.Types.ObjectId, ref: 'SmartBin' },
  relatedCollector:{ type: mongoose.Schema.Types.ObjectId, ref: 'Collector' },
}, { timestamps: true })

SmsLogSchema.index({ createdAt: -1 })
SmsLogSchema.index({ status: 1 })

module.exports = mongoose.model('SmsLog', SmsLogSchema)
