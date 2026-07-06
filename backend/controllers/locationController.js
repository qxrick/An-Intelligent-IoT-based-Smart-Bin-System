// ═══════════════════════════════════════════════════════════════
//  Location Controller — CRUD + geofence management
// ═══════════════════════════════════════════════════════════════
const Location  = require('../models/Location')
const SmartBin  = require('../models/SmartBin')

// ── Seed default UDOM locations (called on first boot) ────────
const DEFAULT_LOCATIONS = [
  { name: 'Block 1 37 A',          code: 'B37A', latitude: -6.215430, longitude: 35.813720, geofenceRadius: 60,  zone: 'CIVE Block 1', description: 'CIVE Block 1 Room 37 A' },
  { name: 'Block 1',               code: 'NB1',  latitude: -6.212494, longitude: 35.814347, geofenceRadius: 60,  zone: 'CIVE Block 1', description: 'CIVE New Block 1 Complex' },
  { name: 'Ecowater',              code: 'ECO',  latitude: -6.216100, longitude: 35.813000, geofenceRadius: 60,  zone: 'CIVE Utilities', description: 'CIVE Ecowater station' },
  { name: 'CIVE Library',          code: 'LIB',  latitude: -6.216030, longitude: 35.812565, geofenceRadius: 60,  zone: 'CIVE Core', description: 'CIVE Campus Library' },
  { name: 'Auditorium',            code: 'AUD',  latitude: -6.216750, longitude: 35.811000, geofenceRadius: 80,  zone: 'CIVE Core', description: 'CIVE Auditorium Complex' },
  { name: 'Administration Block',  code: 'ADM',  latitude: -6.217050, longitude: 35.809250, geofenceRadius: 100, zone: 'CIVE Admin', description: 'CIVE Administration Block' },
  { name: 'Academic Block',        code: 'ACB',  latitude: -6.216100, longitude: 35.808700, geofenceRadius: 80,  zone: 'CIVE Core', description: 'CIVE Academic Block' },
  { name: 'EGA',                   code: 'EGA',  latitude: -6.215100, longitude: 35.808050, geofenceRadius: 70,  zone: 'CIVE Core', description: 'CIVE EGA classrooms' },
  { name: 'LRA',                   code: 'LRA',  latitude: -6.214180, longitude: 35.808370, geofenceRadius: 60,  zone: 'CIVE Lecture Rooms', description: 'CIVE Lecture Room A' },
  { name: 'LRB',                   code: 'LRB',  latitude: -6.214190, longitude: 35.809100, geofenceRadius: 70,  zone: 'CIVE Lecture Rooms', description: 'CIVE Lecture Room B' },
]

exports.seedDefaultLocations = async () => {
  try {
    // Remove obsolete locations not in DEFAULT_LOCATIONS
    const defaultCodes = DEFAULT_LOCATIONS.map(loc => loc.code)
    await Location.deleteMany({ code: { $nin: defaultCodes } })

    for (const loc of DEFAULT_LOCATIONS) {
      await Location.findOneAndUpdate(
        { code: loc.code },
        {
          $set: {
            name: loc.name,
            latitude: loc.latitude,
            longitude: loc.longitude,
            geofenceRadius: loc.geofenceRadius,
            zone: loc.zone,
            description: loc.description
          },
          $setOnInsert: { isActive: true }
        },
        { upsert: true, new: true }
      )
    }
    console.log('📍 Seeded/updated default UDOM locations (clean slate)')
  } catch (err) {
    console.error('❌ Failed to seed default locations:', err.message)
  }
}

// GET /api/locations
exports.getAll = async (req, res) => {
  try {
    const locations = await Location.find()
      .populate('assignedBins', 'binId name isOnline fillLevel locationStatus')
      .sort({ name: 1 })
    res.json({ success: true, data: locations })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/locations/:id
exports.getOne = async (req, res) => {
  try {
    const loc = await Location.findById(req.params.id)
      .populate('assignedBins', 'binId name isOnline fillLevel locationStatus')
    if (!loc) return res.status(404).json({ success: false, message: 'Location not found' })
    res.json({ success: true, data: loc })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// POST /api/locations
exports.create = async (req, res) => {
  try {
    const { name, code, latitude, longitude, geofenceRadius, zone, description } = req.body
    const loc = new Location({ name, code, latitude, longitude, geofenceRadius, zone, description, createdBy: req.user?._id })
    await loc.save()
    res.status(201).json({ success: true, data: loc })
  } catch (err) {
    res.status(400).json({ success: false, message: err.message })
  }
}

// PUT /api/locations/:id
exports.update = async (req, res) => {
  try {
    const { name, code, latitude, longitude, geofenceRadius, zone, description, isActive } = req.body
    const loc = await Location.findByIdAndUpdate(
      req.params.id,
      { name, code, latitude, longitude, geofenceRadius, zone, description, isActive },
      { new: true, runValidators: true }
    )
    if (!loc) return res.status(404).json({ success: false, message: 'Location not found' })
    res.json({ success: true, data: loc })
  } catch (err) {
    res.status(400).json({ success: false, message: err.message })
  }
}

// DELETE /api/locations/:id
exports.remove = async (req, res) => {
  try {
    const loc = await Location.findByIdAndDelete(req.params.id)
    if (!loc) return res.status(404).json({ success: false, message: 'Location not found' })
    res.json({ success: true, message: 'Location deleted' })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// PATCH /api/locations/:id/assign-bin
exports.assignBin = async (req, res) => {
  try {
    const { binId } = req.body
    const bin = await SmartBin.findOne({ $or: [{ binId: binId?.toUpperCase() }, { _id: binId }] })
    if (!bin) return res.status(404).json({ success: false, message: 'Bin not found' })

    // Remove bin from any other location first
    await Location.updateMany({ assignedBins: bin._id }, { $pull: { assignedBins: bin._id } })

    // Assign to this location
    const loc = await Location.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { assignedBins: bin._id } },
      { new: true }
    ).populate('assignedBins', 'binId name isOnline fillLevel')
    if (!loc) return res.status(404).json({ success: false, message: 'Location not found' })

    // Update bin's address to this location name
    bin.location.address  = loc.name
    bin.location.building = loc.name
    await bin.save()

    res.json({ success: true, data: loc })
  } catch (err) {
    res.status(400).json({ success: false, message: err.message })
  }
}

// PATCH /api/locations/:id/unassign-bin
exports.unassignBin = async (req, res) => {
  try {
    const { binId } = req.body
    const bin = await SmartBin.findOne({ $or: [{ binId: binId?.toUpperCase() }, { _id: binId }] })
    if (!bin) return res.status(404).json({ success: false, message: 'Bin not found' })

    const loc = await Location.findByIdAndUpdate(
      req.params.id,
      { $pull: { assignedBins: bin._id } },
      { new: true }
    ).populate('assignedBins', 'binId name isOnline fillLevel')
    if (!loc) return res.status(404).json({ success: false, message: 'Location not found' })

    res.json({ success: true, data: loc })
  } catch (err) {
    res.status(400).json({ success: false, message: err.message })
  }
}

// GET /api/locations/validate?lat=&lon=
exports.validatePoint = async (req, res) => {
  try {
    const { lat, lon } = req.query
    if (!lat || !lon) return res.status(400).json({ success: false, message: 'lat and lon required' })
    const { findNearestLocation } = require('../services/locationService')
    const result = await findNearestLocation(parseFloat(lat), parseFloat(lon))
    res.json({ success: true, data: result })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}
