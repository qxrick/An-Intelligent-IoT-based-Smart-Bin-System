const mongoose = require('mongoose')
const bcrypt   = require('bcryptjs')
const jwt      = require('jsonwebtoken')
const crypto   = require('crypto')

const UserSchema = new mongoose.Schema({
  name:     { type: String, required: true, trim: true },
  username: { type: String, unique: true, lowercase: true, trim: true },
  email:    { type: String, required: true, unique: true, lowercase: true },
  phone:    { type: String, default: '' },
  password: { type: String, required: true, minlength: 4, select: false },
  role:     { type: String, enum: ['admin','collector','supervisor'], default: 'collector' },
  status:   { type: String, enum: ['active','inactive','suspended'], default: 'active' },
  avatar:   { type: String, default: '' },
  resetPasswordToken: String,
  resetPasswordExpire: Date,
  lastLogin: Date,
  activityLog: [{ action: String, timestamp: { type: Date, default: Date.now }, ip: String }],
}, { timestamps: true })

UserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next()
  this.password = await bcrypt.hash(this.password, 12)
  next()
})
UserSchema.methods.getSignedJwtToken = function () {
  return jwt.sign({ id: this._id, role: this.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' })
}
UserSchema.methods.matchPassword   = async function (entered) { return bcrypt.compare(entered, this.password) }
UserSchema.methods.getResetToken   = function () {
  const token = crypto.randomBytes(20).toString('hex')
  this.resetPasswordToken  = crypto.createHash('sha256').update(token).digest('hex')
  this.resetPasswordExpire = Date.now() + 10 * 60 * 1000
  return token
}
module.exports = mongoose.model('User', UserSchema)
