// ── Notification + Auto-SMS Service — UDOM Smart Bin System ──
const Notification = require('../models/Notification')
const Collector    = require('../models/Collector')
const { emitAlert, emitNotification } = require('../socket/socketManager')
const { sendSMS, SMS_TEMPLATES } = require('./smsService')

// ── Resolve assigned collector for a bin ────────────────────
// If primary collector is unavailable → fall back to Evaline
const resolveCollector = async (bin) => {
  try {
    // Try assigned collector first
    let collector = null
    if (bin.assignedCollector) {
      collector = await Collector.findById(bin.assignedCollector)
    }
    // If not found or offline/on_leave, find backup (Evaline)
    if (!collector || collector.status !== 'active') {
      const backup = await Collector.findOne({ name: /evaline/i })
      if (backup) return backup
    }
    return collector
  } catch { return null }
}

const createNotification = async ({ title, message, type, severity='medium', bin, binId, mac, recipients=[], metadata={}, source='system' }) => {
  try {
    const notif = await Notification.create({ title, message, type, severity, bin, binId, mac, recipients, metadata, source })
    if (recipients.length > 0) emitNotification(recipients, notif)
    else emitAlert(notif)
    return notif
  } catch (err) { console.error('Notification error:', err.message) }
}

const triggerBinAlerts = async (bin, previousFill) => {
  const alerts = []

  // Full bin alert (91%+)
  if (bin.fillLevel >= 91 && previousFill < 91) {
    alerts.push(createNotification({
      title:   `${bin.name} is FULL`,
      message: `${bin.name} at ${bin.location?.building || bin.location?.address || 'UDOM'} has reached ${Math.round(bin.fillLevel)}% capacity. Immediate collection required.`,
      type: 'bin_full', severity: 'critical',
      bin: bin._id, binId: bin.binId, mac: bin.mac, source: 'mqtt',
    }))

    // Auto SMS for full bin
    alerts.push((async () => {
      const collector = await resolveCollector(bin)
      if (!collector) return
      const location = bin.location?.building || bin.location?.address || 'UDOM'
      await sendSMS(
        collector.phone,
        SMS_TEMPLATES.BIN_FULL(bin.name, location),
        {
          collectorName:    collector.name,
          assignedBin:      bin.binId,
          messageType:      'bin_full',
          relatedBin:       bin._id,
          relatedCollector: collector._id,
          triggeredBy:      'auto',
          triggeredByUser:  'System',
        }
      )
    })())
  }
  // Nearly full alert (71-90%)
  else if (bin.fillLevel >= 71 && previousFill < 71) {
    alerts.push(createNotification({
      title:   `${bin.name} Nearly Full`,
      message: `${bin.name} at ${bin.location?.building || 'UDOM'} is at ${Math.round(bin.fillLevel)}%. Please schedule a pickup soon.`,
      type: 'bin_full', severity: 'high',
      bin: bin._id, binId: bin.binId, mac: bin.mac, source: 'mqtt',
    }))
  }

  // Sensor offline alert
  if (bin.sensorStatus === 'offline' && bin.isOnline === false) {
    alerts.push(createNotification({
      title:   `Device Offline — ${bin.name}`,
      message: `${bin.name} (${bin.binId}) has gone offline. Check MQTT connection and ESP32 power.`,
      type: 'sensor_fault', severity: 'high',
      bin: bin._id, binId: bin.binId, mac: bin.mac, source: 'mqtt',
    }))

    // Auto SMS for MQTT lost
    alerts.push((async () => {
      const collector = await resolveCollector(bin)
      if (!collector) return
      await sendSMS(
        collector.phone,
        SMS_TEMPLATES.MQTT_LOST(bin.name),
        {
          collectorName:    collector.name,
          assignedBin:      bin.binId,
          messageType:      'mqtt_lost',
          relatedBin:       bin._id,
          relatedCollector: collector._id,
          triggeredBy:      'auto',
          triggeredByUser:  'System',
        }
      )
    })())
  }

  // Sync failure
  if (bin.syncStatus === 'failed') {
    alerts.push(createNotification({
      title:   `Sync Failed — ${bin.name}`,
      message: `Data synchronization failed for ${bin.name}. Last known fill: ${Math.round(bin.fillLevel)}%.`,
      type: 'sensor_fault', severity: 'medium',
      bin: bin._id, binId: bin.binId, mac: bin.mac, source: 'system',
    }))

    // Auto SMS for sync failure
    alerts.push((async () => {
      const collector = await resolveCollector(bin)
      if (!collector) return
      await sendSMS(
        collector.phone,
        SMS_TEMPLATES.SYNC_FAILURE(bin.name),
        {
          collectorName:    collector.name,
          assignedBin:      bin.binId,
          messageType:      'sync_failure',
          relatedBin:       bin._id,
          relatedCollector: collector._id,
          triggeredBy:      'auto',
          triggeredByUser:  'System',
        }
      )
    })())
  }

  await Promise.all(alerts)
}

// ── SMS on bin lock (called from binController) ─────────────
const sendBinLockedSMS = async (bin, lockReason, lockedByName) => {
  try {
    const collector = await resolveCollector(bin)
    if (!collector) return
    const location = bin.location?.building || bin.location?.address || 'UDOM'
    await sendSMS(
      collector.phone,
      SMS_TEMPLATES.BIN_LOCKED(bin.name, location, lockReason),
      {
        collectorName:    collector.name,
        assignedBin:      bin.binId,
        messageType:      'bin_locked',
        relatedBin:       bin._id,
        relatedCollector: collector._id,
        triggeredBy:      'auto',
        triggeredByUser:  lockedByName || 'Admin',
      }
    )
  } catch (err) { console.error('sendBinLockedSMS error:', err.message) }
}

// ── SMS on maintenance request ───────────────────────────────
const sendMaintenanceSMS = async (bin, requestedBy) => {
  try {
    const collector = await resolveCollector(bin)
    if (!collector) return
    const location = bin.location?.building || bin.location?.address || 'UDOM'
    await sendSMS(
      collector.phone,
      SMS_TEMPLATES.MAINTENANCE(bin.name, location),
      {
        collectorName:    collector.name,
        assignedBin:      bin.binId,
        messageType:      'maintenance',
        relatedBin:       bin._id,
        relatedCollector: collector._id,
        triggeredBy:      'auto',
        triggeredByUser:  requestedBy || 'Admin',
      }
    )
  } catch (err) { console.error('sendMaintenanceSMS error:', err.message) }
}

module.exports = { createNotification, triggerBinAlerts, sendBinLockedSMS, sendMaintenanceSMS, resolveCollector }
