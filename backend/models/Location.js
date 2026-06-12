const mongoose = require('mongoose')

const LocationSchema = new mongoose.Schema({
  // ── Identity ──────────────────────────────────────────
  name:        { type: String, required: true, trim: true },
  code:        { type: String, required: true, unique: true, uppercase: true, trim: true }, // e.g. NB1
  description: { type: String, default: '' },
  zone:        { type: String, default: 'Main Campus' },   // Campus zone/area name

  // ── GPS Centre ────────────────────────────────────────
  latitude:    { type: Number, required: true },
  longitude:   { type: Number, required: true },

  // ── Geofence ──────────────────────────────────────────
  geofenceRadius: { type: Number, default: 50, min: 5 },   // metres
  isActive:       { type: Boolean, default: true },

  // ── Assigned bins ─────────────────────────────────────
  assignedBins: [{ type: mongoose.Schema.Types.ObjectId, ref: 'SmartBin' }],

  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true })

module.exports = mongoose.model('Location', LocationSchema)
