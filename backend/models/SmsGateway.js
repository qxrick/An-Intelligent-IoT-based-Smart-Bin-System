const mongoose = require('mongoose')

const SmsGatewaySchema = new mongoose.Schema({
  gatewayIp:       { type: String, default: '192.168.1.15' },
  gatewayPort:     { type: Number, default: 8080 },
  endpoint:        { type: String, default: '/send/sms' },
  isEnabled:       { type: Boolean, default: true },
  lastTestedAt:    { type: Date },
  lastTestStatus:  { type: String, enum: ['success','failed','never'], default: 'never' },
  lastConnectedAt: { type: Date },
  totalSent:       { type: Number, default: 0 },
  totalFailed:     { type: Number, default: 0 },
}, { timestamps: true })

module.exports = mongoose.model('SmsGateway', SmsGatewaySchema)
