const mongoose = require('mongoose')
const CollectorSchema = new mongoose.Schema({
  name:         { type: String, required: true, trim: true },
  phone:        { type: String, required: true },
  email:        { type: String, required: true, unique: true, lowercase: true },
  assignedArea: { type: String, required: true },
  assignedBins: [{ type: mongoose.Schema.Types.ObjectId, ref: 'SmartBin' }],
  shiftStart:   { type: String, default: '06:00' },
  shiftEnd:     { type: String, default: '14:00' },
  status:       { type: String, enum: ['active','offline','on_leave'], default: 'active' },
  isOnline:     { type: Boolean, default: false },
  avatar:       { type: String, default: '' },
  userId:       { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  tripsCompleted: { type: Number, default: 0 },
  rating:       { type: Number, default: 5.0, min: 1, max: 5 },
  lastSeen:     { type: Date },
  notes:        { type: String, default: '' },
}, { timestamps: true })
module.exports = mongoose.model('Collector', CollectorSchema)
