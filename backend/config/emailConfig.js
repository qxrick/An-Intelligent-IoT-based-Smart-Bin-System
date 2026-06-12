const nodemailer = require('nodemailer')
const createTransporter = () => nodemailer.createTransport({
  host: process.env.EMAIL_HOST, port: parseInt(process.env.EMAIL_PORT), secure: false,
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
})
module.exports = createTransporter
