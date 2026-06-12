const createTransporter = require('../config/emailConfig')

const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const t = createTransporter()
    const info = await t.sendMail({ from: process.env.EMAIL_FROM, to, subject, text: text || subject, html: html || `<p>${text}</p>` })
    return { success: true, messageId: info.messageId }
  } catch (err) { console.error('Email error:', err.message); return { success: false, error: err.message } }
}

const sendBinFullAlert = (bin, email) => sendEmail({
  to: email, subject: `🚨 ${bin.name} is Full`,
  html: `<div style="font-family:sans-serif;padding:20px"><h2>🗑️ Bin Full Alert</h2><p><strong>${bin.name}</strong> at ${bin.location?.address} has reached ${bin.fillLevel}%.</p><p style="color:red">Immediate collection required.</p></div>`,
})

const sendPasswordResetEmail = (email, name, resetUrl) => sendEmail({
  to: email, subject: 'SmartBin — Password Reset',
  html: `<div style="font-family:sans-serif;padding:20px"><h2>Password Reset</h2><p>Hello ${name},</p><a href="${resetUrl}" style="background:#0db67e;color:white;padding:12px 24px;border-radius:8px;text-decoration:none">Reset Password</a><p style="color:#666;font-size:12px">Expires in 10 minutes.</p></div>`,
})

module.exports = { sendEmail, sendBinFullAlert, sendPasswordResetEmail }
