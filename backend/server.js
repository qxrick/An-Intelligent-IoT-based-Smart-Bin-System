// ═══════════════════════════════════════════════════════════════
//  INTELLIGENT IOT SMART BIN SYSTEM  —  SERVER v2.0
//
//  Data flow:
//    ESP32 ──MQTT──► mqttManager ──► MongoDB + Socket.IO ──► React Dashboard
//    ESP32 ──HTTP──► /api/iot     ──► MongoDB + Socket.IO ──► React Dashboard
//    Dashboard ──Socket.IO──► browser live updates
//    Dashboard ──REST──► /api/mqtt/cmd ──MQTT──► ESP32
// ═══════════════════════════════════════════════════════════════
const express   = require('express')
const http      = require('http')
const cors      = require('cors')
const helmet    = require('helmet')
const morgan    = require('morgan')
const dotenv    = require('dotenv')
const rateLimit = require('express-rate-limit')
const path      = require('path')

dotenv.config()

const connectDB          = require('./config/db')
const { initSocket }     = require('./socket/socketManager')
const { connectMQTT, getMqttStatus } = require('./mqtt/mqttManager')
const errorHandler       = require('./middlewares/errorHandler')

// ── Routes ────────────────────────────────────────────────────
const authRoutes         = require('./routes/authRoutes')
const userRoutes         = require('./routes/userRoutes')
const binRoutes          = require('./routes/binRoutes')
const collectorRoutes    = require('./routes/collectorRoutes')
const iotRoutes          = require('./routes/iotRoutes')
const mqttRoutes         = require('./routes/mqttRoutes')
const messageRoutes      = require('./routes/messageRoutes')
const notificationRoutes = require('./routes/notificationRoutes')
const maintenanceRoutes  = require('./routes/maintenanceRoutes')
const analyticsRoutes    = require('./routes/analyticsRoutes')
const smsRoutes          = require('./routes/smsRoutes')
const locationRoutes     = require('./routes/locationRoutes')

// ── Connect MongoDB ─────────────────────────────────────────────────────
connectDB().then(() => {
  const { seedDefaultLocations } = require('./controllers/locationController')
  seedDefaultLocations().catch(console.error)
})

const app    = express()
const server = http.createServer(app)

// ── Socket.IO (must init before MQTT so emitters are ready) ──
initSocket(server)

// ── MQTT (connect after socket so broadcasts work) ────────────
connectMQTT()

// ── Security middleware ───────────────────────────────────────
app.use(helmet())
app.use(cors({
  origin:       process.env.CLIENT_URL || 'http://localhost:5173',
  credentials:  true,
  methods:      ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders:['Content-Type','Authorization'],
}))

// ── Rate limiting ─────────────────────────────────────────────
app.use('/api/', rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15*60*1000,
  max:      parseInt(process.env.RATE_LIMIT_MAX)        || 200,
  message:  { success:false, message:'Too many requests.' },
  standardHeaders:true, legacyHeaders:false,
}))
app.use('/api/auth/', rateLimit({
  windowMs: 15*60*1000, max:20,
  message:  { success:false, message:'Too many auth attempts.' },
}))
// IoT endpoint gets higher limit — ESP32 posts frequently
app.use('/api/iot/', rateLimit({
  windowMs: 60*1000, max:500,
  message:  { success:false, message:'IoT rate limit exceeded.' },
}))

// ── Body parsing ──────────────────────────────────────────────
app.use(express.json({ limit:'10mb' }))
app.use(express.urlencoded({ extended:true, limit:'10mb' }))
if (process.env.NODE_ENV === 'development') app.use(morgan('dev'))

// ── Static files ──────────────────────────────────────────────
app.use('/uploads', express.static(path.join(__dirname,'uploads')))

// ── Health check ──────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    success:     true,
    message:     'SmartBin API v2.0 running',
    version:     '2.0.0',
    timestamp:   new Date().toISOString(),
    environment: process.env.NODE_ENV,
    mqtt:        getMqttStatus(),
    services:    { rest: true, socketio: true, mqtt: getMqttStatus().connected },
  })
})

// ── API Routes ────────────────────────────────────────────────
app.use('/api/auth',          authRoutes)
app.use('/api/users',         userRoutes)
app.use('/api/bins',          binRoutes)
app.use('/api/collectors',    collectorRoutes)
app.use('/api/iot',           iotRoutes)          // HTTP fallback for ESP32
app.use('/api/mqtt',          mqttRoutes)          // Dashboard → bin commands
app.use('/api/messages',      messageRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/maintenance',   maintenanceRoutes)
app.use('/api/analytics',     analyticsRoutes)
app.use('/api/sms',           smsRoutes)
app.use('/api/locations',     locationRoutes)

// ── 404 ───────────────────────────────────────────────────────
app.use('*', (req, res) => {
  res.status(404).json({ success:false, message:`Route ${req.originalUrl} not found` })
})

// ── Global error handler ──────────────────────────────────────
app.use(errorHandler)

// ── Start ─────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000
server.listen(PORT, () => {
  console.log('\n╔═══════════════════════════════════════════╗')
  console.log('║   🗑️  SmartBin IoT System  v2.0           ║')
  console.log('╠═══════════════════════════════════════════╣')
  console.log(`║  REST  → http://localhost:${PORT}/api       ║`)
  console.log(`║  WS    → ws://localhost:${PORT}             ║`)
  console.log(`║  MQTT  → ${process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883'}`)
  console.log(`║  Mode  → ${process.env.NODE_ENV}`)
  console.log('╚═══════════════════════════════════════════╝\n')
})

// ── Handle port-in-use and other listen errors cleanly ───────
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌  Port ${PORT} is already in use.`)
    console.error(`    Kill the existing process first:`)
    console.error(`    PowerShell: Stop-Process -Id (Get-NetTCPConnection -LocalPort ${PORT}).OwningProcess -Force`)
    console.error(`    Then restart the server.\n`)
    process.exit(1)
  } else {
    console.error('Server error:', err.message)
    process.exit(1)
  }
})

process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err.message)
  server.close(() => process.exit(1))
})

module.exports = { app, server }
