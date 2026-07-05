const mongoose = require('mongoose')

const ReadingSchema = new mongoose.Schema({
  fillLevel:  { type: Number, min: 0, max: 100 },
  latitude:   { type: Number },
  longitude:  { type: Number },
  source:     { type: String, enum: ['mqtt','http','manual'], default: 'mqtt' },
  timestamp:  { type: Date, default: Date.now },
})

const SmartBinSchema = new mongoose.Schema({
  // ── Identifiers ───────────────────────────────────────
  binId:  { type: String, required: true, unique: true, uppercase: true, trim: true },
  mac:    { type: String, lowercase: true, trim: true, index: true },
  clientId: { type: String, unique: true, sparse: true, trim: true, index: true },
  name:   { type: String, required: true },

  // ── UDOM Location ─────────────────────────────────────
  location: {
    address:   { type: String, default: 'University of Dodoma (UDOM)' },
    building:  { type: String, default: '' },
    latitude:  { type: Number, default: -6.2175 },
    longitude: { type: Number, default: 35.8150 },
    zone:      { type: String, default: '' },
  },

  // ── Fill level only (no temperature/gas/battery per spec) ──
  fillLevel:  { type: Number, default: 0, min: 0, max: 100 },
  capacity:   { type: Number, default: 100 },
  binStatus:  { type: String, enum: ['empty','half_full','nearly_full','full','locked','fault'], default: 'empty' },
  mqttStatus: { type: String, enum: ['AVAILABLE','FULL','LOCKED','FAULT','OFFLINE'], default: 'OFFLINE' },

  // ── Lock feature ──────────────────────────────────────
  isLocked:      { type: Boolean, default: false },
  lockReason:    { type: String, default: '' },
  lockedAt:      { type: Date },
  lockedBy:      { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  lockedByName:  { type: String, default: '' },
  lockHistory: [{
    reason:    String,
    lockedAt:  Date,
    unlockedAt:Date,
    lockedBy:  String,
    action:    { type: String, enum: ['locked','unlocked'] },
  }],

  // ── MQTT Connectivity ─────────────────────────────────
  sensorStatus:  { type: String, enum: ['online','offline','waiting'], default: 'offline' },
  isOnline:      { type: Boolean, default: false },
  lastMqttSeen:  { type: Date },
  lastHeartbeat: { type: Date },
  lastUpdated:   { type: Date, default: Date.now },
  syncStatus:    { type: String, enum: ['synced','waiting','failed','disconnected'], default: 'waiting' },

  // ── GPS Location Validation ──────────────────────────
  locationStatus:       { type: String, enum: ['verified','mismatch','unassigned','unknown'], default: 'unknown' },
  detectedLocationName: { type: String, default: '' },
  detectedLocationCode: { type: String, default: '' },
  locationDistanceM:    { type: Number, default: 0 },
  locationCheckedAt:    { type: Date },
  locationMismatchAt:   { type: Date },

  // ── Assignment ────────────────────────────────────────
  assignedCollector: { type: mongoose.Schema.Types.ObjectId, ref: 'Collector' },
  isActive: { type: Boolean, default: true },
  notes:    { type: String, default: '' },

  // ── History ───────────────────────────────────────────
  history: [ReadingSchema],
}, { timestamps: true })

SmartBinSchema.methods.calculateStatus = function () {
  if (this.isLocked)         return 'locked'
  if (this.fillLevel <= 40)  return 'empty'
  if (this.fillLevel <= 70)  return 'half_full'
  if (this.fillLevel <= 90)  return 'nearly_full'
  return 'full'
}

SmartBinSchema.methods.calculateMqttStatus = function () {
  if (this.isLocked)         return 'LOCKED'
  if (!this.isOnline)        return 'OFFLINE'
  if (this.fillLevel >= 91)  return 'FULL'
  if (this.sensorStatus === 'fault') return 'FAULT'
  return 'AVAILABLE'
}

SmartBinSchema.pre('save', function (next) {
  this.binStatus  = this.calculateStatus()
  this.mqttStatus = this.calculateMqttStatus()
  this.lastUpdated = new Date()
  if (this.history.length > 200) this.history = this.history.slice(-200)
  next()
})

module.exports = mongoose.model('SmartBin', SmartBinSchema)
