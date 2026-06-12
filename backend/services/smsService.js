// ── SMS Gateway Service ────────────────────────────────────────
// Sends real SMS via Android SMS Gateway app on the local network.
// Gateway app runs on an Android phone with a Tanzanian SIM card,
// connected to the same LAN as the server.
//
// Expected gateway HTTP API:
//   POST http://<ip>:<port><endpoint>
//   Body: { "phoneNumber": "+255...", "message": "..." }
// ─────────────────────────────────────────────────────────────
const http    = require('http')
const SmsLog  = require('../models/SmsLog')
const SmsGateway = require('../models/SmsGateway')

// ── Get live gateway config (DB first, then env fallback) ────
const getGatewayConfig = async () => {
  try {
    const cfg = await SmsGateway.findOne()
    if (cfg) return {
      ip:       cfg.gatewayIp,
      port:     cfg.gatewayPort,
      endpoint: cfg.endpoint,
      enabled:  cfg.isEnabled,
      configId: cfg._id,
    }
  } catch {}
  return {
    ip:       process.env.SMS_GATEWAY_IP       || '192.168.1.15',
    port:     parseInt(process.env.SMS_GATEWAY_PORT) || 8080,
    endpoint: process.env.SMS_GATEWAY_ENDPOINT || '/send/sms',
    enabled:  true,
    configId: null,
  }
}

// ── Low-level HTTP POST to Android gateway ───────────────────
const postToGateway = (ip, port, endpoint, phoneNumber, message) => {
  return new Promise((resolve, reject) => {
    // Clean and validate hostname/IP address to avoid HTTP request failures
    let cleanIp = (ip || '').trim()
    let finalPort = port

    if (cleanIp.startsWith('http://')) {
      cleanIp = cleanIp.substring(7)
    } else if (cleanIp.startsWith('https://')) {
      cleanIp = cleanIp.substring(8)
    }

    // Strip trailing path/slash if present
    if (cleanIp.includes('/')) {
      cleanIp = cleanIp.split('/')[0]
    }

    // If port was included in the IP settings (e.g. 192.168.1.15:8080)
    if (cleanIp.includes(':')) {
      const parts = cleanIp.split(':')
      cleanIp = parts[0]
      finalPort = parseInt(parts[1]) || port
    }

    // Create a highly compatible body mapping for different SMS Gateway apps
    const body = JSON.stringify({
      phoneNumber: phoneNumber, // standard
      to: phoneNumber,          // Capire/SMS Gateway standard
      phone: phoneNumber,        // Alternative API
      number: phoneNumber,       // Alternative API
      message: message
    })

    const options = {
      hostname: cleanIp,
      port: finalPort,
      path:     endpoint,
      method:   'POST',
      headers:  {
        'Content-Type':   'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
      timeout: 8000,
    }
    const req = http.request(options, (res) => {
      let data = ''
      res.on('data', chunk => { data += chunk })
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ success: true, statusCode: res.statusCode, response: data })
        } else {
          reject(new Error(`Gateway returned HTTP ${res.statusCode}: ${data}`))
        }
      })
    })
    req.on('timeout', () => { req.destroy(); reject(new Error('Gateway request timed out')) })
    req.on('error',   (err) => reject(err))
    req.write(body)
    req.end()
  })
}

// ── Main sendSMS helper (called by all modules) ──────────────
/**
 * sendSMS(phoneNumber, message, logData?)
 *
 * logData: { collectorName, assignedBin, messageType, relatedBin,
 *             relatedCollector, triggeredBy, triggeredByUser }
 *
 * Returns: { success, logId, error? }
 */
const sendSMS = async (phoneNumber, message, logData = {}) => {
  const cfg = await getGatewayConfig()

  // Pre-create log entry as pending
  let log
  try {
    log = await SmsLog.create({
      collectorName:   logData.collectorName   || 'Unknown',
      phoneNumber,
      assignedBin:     logData.assignedBin     || '',
      message,
      messageType:     logData.messageType     || 'custom',
      status:          'pending',
      triggeredBy:     logData.triggeredBy     || 'auto',
      triggeredByUser: logData.triggeredByUser || 'System',
      relatedBin:      logData.relatedBin      || undefined,
      relatedCollector:logData.relatedCollector|| undefined,
    })
  } catch (err) {
    console.error('SmsLog pre-create error:', err.message)
  }

  if (!cfg.enabled) {
    if (log) { log.status = 'failed'; log.gatewayResponse = 'SMS Gateway disabled'; await log.save() }
    console.warn('⚠️  SMS Gateway is disabled — skipping send')
    return { success: false, error: 'Gateway disabled' }
  }

  try {
    console.log(`📱 SMS → ${phoneNumber} via ${cfg.ip}:${cfg.port}${cfg.endpoint}`)
    const result = await postToGateway(cfg.ip, cfg.port, cfg.endpoint, phoneNumber, message)

    // Mark sent
    if (log) {
      log.status          = 'sent'
      log.sentAt          = new Date()
      log.gatewayResponse = result.response || 'OK'
      await log.save()
    }

    // Update gateway counters
    if (cfg.configId) {
      await SmsGateway.findByIdAndUpdate(cfg.configId, {
        $inc: { totalSent: 1 },
        lastConnectedAt: new Date(),
      })
    }

    console.log(`✅ SMS sent to ${phoneNumber}`)
    return { success: true, logId: log?._id }

  } catch (err) {
    console.error(`❌ SMS failed to ${phoneNumber}:`, err.message)

    if (log) {
      log.status          = 'failed'
      log.gatewayResponse = err.message
      await log.save()
    }
    if (cfg.configId) {
      await SmsGateway.findByIdAndUpdate(cfg.configId, { $inc: { totalFailed: 1 } })
    }
    return { success: false, error: err.message, logId: log?._id }
  }
}

// ── Pre-built SMS message templates ─────────────────────────
const SMS_TEMPLATES = {
  BIN_FULL: (binName, location) =>
    `Smart Bin Alert:\n${binName} located at ${location} is FULL.\nWaste collection is required immediately.\nUniversity of Dodoma Smart Bin System.`,

  BIN_LOCKED: (binName, location, reason) =>
    `Maintenance Notice:\n${binName} at ${location} has been locked.\nReason: ${reason}.\nPlease inspect the bin.\nUniversity of Dodoma.`,

  MQTT_LOST: (binName) =>
    `Connectivity Alert:\n${binName} communication has been lost.\nPlease inspect the device connection.\nUniversity of Dodoma.`,

  SYNC_FAILURE: (binName) =>
    `System Alert:\n${binName} failed to synchronize with the Smart Bin Server.\nImmediate inspection required.`,

  MAINTENANCE: (binName, location) =>
    `Maintenance Required:\nPlease inspect ${binName} at ${location}.\nA maintenance request has been submitted.`,

  COLLECT_WASTE: (binName, location) =>
    `Collection Request:\nPlease collect waste from ${binName} at ${location}.\nUniversity of Dodoma Smart Bin System.`,

  DEVICE_OFFLINE: (binName) =>
    `Device Alert:\n${binName} is offline.\nPlease check the device and MQTT connection.\nUniversity of Dodoma.`,

  INSPECTION: (binName, location) =>
    `Inspection Request:\nPlease inspect ${binName} at ${location}.\nUniversity of Dodoma Smart Bin System.`,

  BIN_LOCKED_QUICK: (binName) =>
    `Maintenance Notice:\n${binName} has been locked by the administrator.\nPlease contact system admin for details.\nUniversity of Dodoma.`,

  LOCATION_MISMATCH: (binName, assignedLocation, detectedLocation, distanceM) =>
    `Location Alert [UDOM SmartBin]:\n${binName} is detected OUTSIDE its assigned area.\nAssigned: ${assignedLocation}\nDetected near: ${detectedLocation} (${distanceM}m away)\nPlease verify the bin location immediately.\nUniversity of Dodoma Smart Bin System.`,

  LOCATION_RESTORED: (binName, locationName) =>
    `Location Update [UDOM SmartBin]:\n${binName} is now back within its assigned area: ${locationName}.\nNo further action required.\nUniversity of Dodoma Smart Bin System.`,
}

module.exports = { sendSMS, getGatewayConfig, SMS_TEMPLATES }
