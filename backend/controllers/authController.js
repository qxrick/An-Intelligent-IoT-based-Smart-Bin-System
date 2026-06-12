const crypto = require('crypto'), User = require('../models/User')
const { sendPasswordResetEmail } = require('../services/emailService')

const sendToken = (user, code, res) => {
  const token = user.getSignedJwtToken()
  res.status(code).json({
    success:true, token,
    user: { id:user._id, name:user.name, username:user.username, email:user.email, phone:user.phone, role:user.role, status:user.status, avatar:user.avatar }
  })
}

// Login with username OR email
exports.login = async (req, res, next) => {
  try {
    const { username, email, password } = req.body
    const identifier = username || email
    if (!identifier || !password)
      return res.status(400).json({ success:false, message:'Username/email and password required' })

    // Search by username OR email
    const user = await User.findOne({
      $or: [{ username: identifier.toLowerCase() }, { email: identifier.toLowerCase() }]
    }).select('+password')

    if (!user) return res.status(401).json({ success:false, message:'Invalid credentials' })
    if (user.status !== 'active') return res.status(401).json({ success:false, message:'Account is inactive' })
    if (!(await user.matchPassword(password)))
      return res.status(401).json({ success:false, message:'Invalid credentials' })

    user.lastLogin = new Date()
    user.activityLog.push({ action:'login', ip:req.ip })
    await user.save({ validateBeforeSave:false })
    sendToken(user, 200, res)
  } catch(err) { next(err) }
}

exports.register = async (req, res, next) => {
  try {
    const { name, username, email, phone, password, role } = req.body
    const r = (role==='admin' && req.user?.role!=='admin') ? 'collector' : (role||'collector')
    const user = await User.create({ name, username:username||email?.split('@')[0], email, phone:phone||'', password, role:r })
    sendToken(user, 201, res)
  } catch(err) { next(err) }
}

exports.getMe          = async (req, res)      => res.json({ success:true, data:req.user })
exports.logout         = (req, res)            => res.json({ success:true, message:'Logged out' })
exports.forgotPassword = async (req, res, next) => {
  try {
    const user = await User.findOne({ $or:[{ email:req.body.email },{ username:req.body.username }] })
    if (!user) return res.status(404).json({ success:false, message:'No user found' })
    const token = user.getResetToken()
    await user.save({ validateBeforeSave:false })
    await sendPasswordResetEmail(user.email, user.name, `${process.env.CLIENT_URL}/reset-password/${token}`)
    res.json({ success:true, message:'Reset email sent' })
  } catch(err) { next(err) }
}
exports.resetPassword = async (req, res, next) => {
  try {
    const hashed = crypto.createHash('sha256').update(req.params.token).digest('hex')
    const user   = await User.findOne({ resetPasswordToken:hashed, resetPasswordExpire:{ $gt:Date.now() } })
    if (!user) return res.status(400).json({ success:false, message:'Invalid or expired token' })
    user.password=req.body.password; user.resetPasswordToken=undefined; user.resetPasswordExpire=undefined
    await user.save()
    sendToken(user, 200, res)
  } catch(err) { next(err) }
}
exports.changePassword = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('+password')
    if (!(await user.matchPassword(req.body.currentPassword)))
      return res.status(401).json({ success:false, message:'Current password incorrect' })
    user.password = req.body.newPassword; await user.save()
    sendToken(user, 200, res)
  } catch(err) { next(err) }
}
