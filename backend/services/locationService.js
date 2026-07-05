// ═══════════════════════════════════════════════════════════════
//  Location Service — GPS validation & geofence checks
//  Called every time MQTT data arrives with lat/lon coordinates.
//  University of Dodoma (UDOM) Smart Bin System · Group 009
// ═══════════════════════════════════════════════════════════════
const Location  = require('../models/Location')
const SmartBin  = require('../models/SmartBin')
const { emitBinUpdate, emitLocationAlert } = require('../socket/socketManager')
const { buildBinPayload } = require('../mqtt/mqttManager')

// ── Haversine distance (metres) ───────────────────────────────
function haversineDistance(lat1, lon1, lat2, lon2) {
  const R    = 6371000 // Earth radius in metres
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a    =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// ── Find the nearest registered UDOM location ─────────────────
async function findNearestLocation(lat, lon) {
  const locations = await Location.find({ isActive: true })
  if (!locations.length) return null

  let nearest = null
  let minDist = Infinity

  for (const loc of locations) {
    const d = haversineDistance(lat, lon, loc.latitude, loc.longitude)
    if (d < minDist) { minDist = d; nearest = loc }
  }

  return { location: nearest, distanceM: Math.round(minDist) }
}

// ── Validate bin GPS against its assigned location ───────────
// Returns { status, nearestLocation, distanceM, assignedLocation }
async function validateBinGPS(bin, lat, lon) {
  const result = await findNearestLocation(lat, lon)
  if (!result) return { status: 'unknown', nearestLocation: null, distanceM: null }

  const { location: nearest, distanceM } = result

  // Find the location that has this bin assigned
  const assignedLoc = await Location.findOne({ assignedBins: bin._id, isActive: true })

  const withinGeofence = distanceM <= nearest.geofenceRadius

  if (!assignedLoc) {
    // No assigned location — just record nearest
    return {
      status: withinGeofence ? 'verified' : 'unassigned',
      nearestLocation: nearest,
      assignedLocation: null,
      distanceM,
    }
  }

  const distToAssigned  = haversineDistance(lat, lon, assignedLoc.latitude, assignedLoc.longitude)
  const withinAssigned  = distToAssigned <= assignedLoc.geofenceRadius

  return {
    status:           withinAssigned ? 'verified' : 'mismatch',
    nearestLocation:  nearest,
    assignedLocation: assignedLoc,
    distanceM:        Math.round(distToAssigned),
    nearestDistanceM: distanceM,
  }
}

// ── Main entry point — called from mqttManager ────────────────
// Accepts either mac, clientId or binId for flexible MQTT payload support
async function processGPSUpdate(macOrBinId, lat, lon) {
  if (lat == null || lon == null) return null

  // Support MAC address, clientId, and binId lookup
  const bin = await SmartBin.findOne({
    $or: [
      { mac: macOrBinId },
      { clientId: macOrBinId },
      { binId: macOrBinId?.toUpperCase() }
    ]
  })
  if (!bin) return null

  const validation = await validateBinGPS(bin, lat, lon)
  const prev        = bin.locationStatus

  // Update bin GPS + validation result
  bin.location.latitude    = lat
  bin.location.longitude   = lon
  bin.locationStatus       = validation.status
  bin.detectedLocationName = validation.nearestLocation?.name || ''
  bin.detectedLocationCode = validation.nearestLocation?.code || ''
  bin.locationDistanceM    = validation.distanceM ?? 0
  bin.locationCheckedAt    = new Date()

  if (validation.status === 'mismatch') {
    bin.locationMismatchAt = new Date()
  }

  await bin.save()

  // Emit live update to dashboard
  emitBinUpdate(buildBinPayload(bin))

  // Emit location-specific event (consumed by BinMapView + App.jsx)
  emitLocationAlert({
    binId:            bin.binId,
    binName:          bin.name,
    mac:              bin.mac,
    status:           validation.status,
    lat,  lon,
    nearestLocation:  validation.nearestLocation?.name,
    assignedLocation: validation.assignedLocation?.name,
    distanceM:        validation.distanceM,
    timestamp:        new Date(),
  })

  // ── Mismatch: generate notification + SMS alert ──────────
  if (validation.status === 'mismatch' && prev !== 'mismatch') {
    const { createNotification } = require('./notificationService')
    await createNotification({
      title:    `Location Mismatch — ${bin.name}`,
      message:  `${bin.name} (${bin.binId}) detected at "${validation.nearestLocation?.name}" but assigned to "${validation.assignedLocation?.name}". Distance from assigned: ${validation.distanceM}m.`,
      type:     'location_mismatch',
      severity: 'high',
      bin:      bin._id,
      binId:    bin.binId,
      mac:      bin.mac,
      source:   'mqtt',
    })
    console.log(`⚠️  Location mismatch: ${bin.binId} — ${validation.distanceM}m from assigned`)

    // Auto SMS: notify the assigned collector about the mismatch
    try {
      const { sendSMS, SMS_TEMPLATES } = require('./smsService')
      const Collector = require('../models/Collector')
      let collector = null
      if (bin.assignedCollector) {
        collector = await Collector.findById(bin.assignedCollector)
      }
      if (!collector || collector.status !== 'active') {
        collector = await Collector.findOne({ name: /evaline/i })
      }
      if (collector) {
        const assignedName = validation.assignedLocation?.name || 'assigned area'
        const detectedName = validation.nearestLocation?.name  || 'unknown location'
        await sendSMS(
          collector.phone,
          SMS_TEMPLATES.LOCATION_MISMATCH(bin.name, assignedName, detectedName, validation.distanceM),
          {
            collectorName:    collector.name,
            assignedBin:      bin.binId,
            messageType:      'location_mismatch',
            relatedBin:       bin._id,
            relatedCollector: collector._id,
            triggeredBy:      'auto',
            triggeredByUser:  'System',
          }
        )
      }
    } catch (err) {
      console.error('Location mismatch SMS error:', err.message)
    }
  }

  // ── Verified (transitioning from mismatch): log recovery ──
  if (validation.status === 'verified' && prev === 'mismatch') {
    const { createNotification } = require('./notificationService')
    await createNotification({
      title:    `Location Verified — ${bin.name}`,
      message:  `${bin.name} (${bin.binId}) is back within its assigned area: "${validation.assignedLocation?.name}".`,
      type:     'location_mismatch',
      severity: 'low',
      bin:      bin._id,
      binId:    bin.binId,
      mac:      bin.mac,
      source:   'mqtt',
    })
    console.log(`✅ Location restored: ${bin.binId} — now within ${validation.assignedLocation?.name}`)
  }

  return validation
}

module.exports = { haversineDistance, findNearestLocation, validateBinGPS, processGPSUpdate }
