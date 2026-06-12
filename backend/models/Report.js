const mongoose = require('mongoose')
const ReportSchema = new mongoose.Schema({
  reportType:  { type: String, enum: ['daily','weekly','monthly','custom'], required: true },
  period:      { startDate: Date, endDate: Date },
  generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  data:        mongoose.Schema.Types.Mixed,
  status:      { type: String, enum: ['generating','ready','failed'], default: 'ready' },
}, { timestamps: true })
module.exports = mongoose.model('Report', ReportSchema)
