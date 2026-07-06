// ═══════════════════════════════════════════════
//  Socket.IO Manager — bridges MQTT → Dashboard
// ═══════════════════════════════════════════════
const { Server } = require('socket.io')
let io

const initSocket = (server) => {
  const clientUrl  = process.env.CLIENT_URL || 'http://localhost:5173'
  // Accept both the configured CLIENT_URL and the Vite fallback port
  const corsOrigins = [
    clientUrl,
    'http://localhost:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
  ]

  io = new Server(server, {
    cors: {
      origin:      corsOrigins,
      methods:     ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout:   60000,
    pingInterval:  25000,
  })

  io.on('connection', (socket) => {
    console.log(`🔌 Socket.IO client connected  — id: ${socket.id}  origin: ${socket.handshake.headers.origin || 'unknown'}`)
    socket.on('join_room',   (room) => { socket.join(room); console.log(`   Socket ${socket.id} joined room: ${room}`) })
    socket.on('leave_room',  (room) => socket.leave(room))
    socket.on('collector_status', ({ collectorId, isOnline }) => io.emit('collector_status_update', { collectorId, isOnline, timestamp: new Date() }))
    socket.on('typing',      ({ to, from }) => io.to(to).emit('user_typing',      { from }))
    socket.on('stop_typing', ({ to })       => io.to(to).emit('user_stop_typing'))
    socket.on('disconnect',  (reason)       => console.log(`🔌 Socket.IO client disconnected — id: ${socket.id}  reason: ${reason}`))
  })

  console.log(`✅ Socket.IO initialized — CORS origins: ${corsOrigins.join(', ')}`)
  return io
}

const emitBinUpdate     = (data)          => { console.log(`📡 [socketManager] emitBinUpdate → binId: ${data?.binId}`); io?.emit('bin_update', data) }
const emitAlert         = (alert)         => io?.emit('new_alert', alert)
const emitMessage       = (userId, msg)   => io?.to(`user_${userId}`).emit('new_message', msg)
const emitNotification  = (ids, notif)    => ids.forEach(id => io?.to(`user_${id}`).emit('new_notification', notif))
const emitSystemAlert   = (data)          => io?.emit('system_alert', data)
const emitMqttStatus    = (status)        => io?.emit('mqtt_status', status)
const emitLocationAlert = (data)          => io?.emit('location_alert', data)
const getIO             = ()              => io

module.exports = { initSocket, emitBinUpdate, emitAlert, emitMessage, emitNotification, emitSystemAlert, emitMqttStatus, emitLocationAlert, getIO }

