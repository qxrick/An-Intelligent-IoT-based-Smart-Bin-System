const mongoose = require('mongoose')
const MaintenanceLogSchema = new mongoose.Schema({
  bin:             { type: mongoose.Schema.Types.ObjectId, ref: 'SmartBin', required: true },
  binId:           String,
  maintenanceType: { type: String, enum: ['routine','sensor_repair','battery_replacement','cleaning','software_update','hardware_fault','other'], required: true },
  description:     { type: String, required: true },
  technicianName:  { type: String, required: true },
  technicianId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  repairStatus:    { type: String, enum: ['pending','in_progress','completed','cancelled'], default: 'pending' },
  priority:        { type: String, enum: ['low','medium','high','critical'], default: 'medium' },
  scheduledDate:   Date,
  completedDate:   Date,
  cost:            { type: Number, default: 0 },
  partsReplaced:   [String],
  notes:           { type: String, default: '' },
}, { timestamps: true })
module.exports = mongoose.model('MaintenanceLog', MaintenanceLogSchema)
