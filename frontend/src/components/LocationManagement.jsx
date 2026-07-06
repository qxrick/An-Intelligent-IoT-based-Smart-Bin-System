// ═══════════════════════════════════════════════════════════════
//  LocationManagement.jsx — Admin UDOM Location Manager
//  University of Dodoma (UDOM) Smart Bin System
//  Group 009
// ═══════════════════════════════════════════════════════════════
import React, { useState, useEffect, useCallback } from 'react'
import {
  MapPin, Plus, Edit3, Trash2, Save, X, ChevronDown, ChevronUp,
  CheckCircle, AlertTriangle, Navigation, Wifi, WifiOff,
  Layers, Users, RefreshCw, Target, Radio, Building2,
} from 'lucide-react'
import { MapContainer, TileLayer, Marker, Popup, Circle, useMapEvents } from 'react-leaflet'
import { locationAPI, binAPI } from '../api/services'

function LocationPicker({ position, onLocationSelect }) {
  useMapEvents({
    click(e) {
      onLocationSelect(e.latlng.lat, e.latlng.lng)
    }
  })
  return position ? <Marker position={position} /> : null
}

// ── Helpers ──────────────────────────────────────────────────
const STATUS_COLORS = {
  verified:   { bg: 'bg-green-100 dark:bg-green-900/30',  text: 'text-green-700 dark:text-green-400',  dot: 'bg-green-500',  label: 'Verified' },
  mismatch:   { bg: 'bg-red-100 dark:bg-red-900/30',      text: 'text-red-700 dark:text-red-400',      dot: 'bg-red-500 animate-pulse', label: 'Mismatch' },
  unassigned: { bg: 'bg-yellow-100 dark:bg-yellow-900/30',text: 'text-yellow-700 dark:text-yellow-400',dot: 'bg-yellow-400', label: 'Unassigned' },
  unknown:    { bg: 'bg-slate-100 dark:bg-slate-700',     text: 'text-slate-600 dark:text-slate-400',  dot: 'bg-slate-400',  label: 'Unknown' },
}

function StatusBadge({ status }) {
  const s = STATUS_COLORS[status] || STATUS_COLORS.unknown
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-xs font-600 ${s.bg} ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  )
}

// ── Empty state ───────────────────────────────────────────────
function EmptyState({ onAdd }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-16 h-16 bg-brand-50 dark:bg-brand-900/20 rounded-2xl flex items-center justify-center mb-4">
        <MapPin size={28} className="text-brand-400" />
      </div>
      <h3 className="text-lg font-700 text-slate-900 dark:text-white mb-1">No Locations Yet</h3>
      <p className="text-sm text-slate-400 max-w-sm mb-4">
        Add UDOM campus locations to enable geofence-based bin tracking and location verification.
      </p>
      <button onClick={onAdd}
        className="flex items-center gap-2 px-4 py-2 bg-brand-500 text-white text-sm font-600 rounded-xl hover:bg-brand-600 transition-colors">
        <Plus size={15} /> Add First Location
      </button>
    </div>
  )
}

// ── Location Form Modal ───────────────────────────────────────
function LocationModal({ location, bins, onClose, onSave }) {
  const isEdit = !!location?._id
  const [form, setForm] = useState({
    name:           location?.name || '',
    code:           location?.code || '',
    description:    location?.description || '',
    zone:           location?.zone || 'Main Campus',
    latitude:       location?.latitude ?? -6.1722,
    longitude:      location?.longitude ?? 35.7395,
    geofenceRadius: location?.geofenceRadius ?? 60,
    isActive:       location?.isActive ?? true,
  })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const validate = () => {
    const e = {}
    if (!form.name.trim())       e.name = 'Name is required'
    if (!form.code.trim())       e.code = 'Code is required'
    if (!form.latitude)          e.latitude = 'Latitude required'
    if (!form.longitude)         e.longitude = 'Longitude required'
    if (form.geofenceRadius < 5) e.geofenceRadius = 'Min radius is 5 m'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return
    setSaving(true)
    try {
      await onSave({ ...form, latitude: parseFloat(form.latitude), longitude: parseFloat(form.longitude), geofenceRadius: parseInt(form.geofenceRadius) })
      onClose()
    } catch (err) {
      setErrors({ general: err.response?.data?.message || err.message })
    } finally {
      setSaving(false)
    }
  }

  const field = (key, label, type='text', extra={}) => (
    <div>
      <label className="block text-xs font-600 text-slate-600 dark:text-slate-400 mb-1">{label}</label>
      <input
        type={type}
        step={type === 'number' ? 'any' : undefined}
        value={form[key]}
        onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
        className={`w-full px-3 py-2 text-sm rounded-xl border ${errors[key] ? 'border-red-400 dark:border-red-600' : 'border-slate-200 dark:border-slate-700'} bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500`}
        {...extra}
      />
      {errors[key] && <p className="text-xs text-red-500 mt-1">{errors[key]}</p>}
    </div>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg mx-4 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-700 text-slate-900 dark:text-white flex items-center gap-2">
            <MapPin size={16} className="text-brand-500" />
            {isEdit ? 'Edit Location' : 'Add New UDOM Location'}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {errors.general && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 rounded-xl text-sm">
              <AlertTriangle size={14} /> {errors.general}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {field('name', 'Location Name', 'text', { placeholder: 'e.g. New Block 1' })}
            {field('code', 'Location Code', 'text', { placeholder: 'e.g. NB1', style: { textTransform: 'uppercase' } })}
          </div>
          {field('zone', 'Campus Zone', 'text', { placeholder: 'e.g. New Block Zone' })}
          {field('description', 'Description', 'text', { placeholder: 'Short description of this location' })}

          <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 space-y-3">
            <p className="text-xs font-700 text-slate-500 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1">
              <Navigation size={11} /> GPS Coordinates (UDOM Campus)
            </p>
            <div className="h-48 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 mb-3 relative z-0">
              <MapContainer center={[form.latitude || -6.2154, form.longitude || 35.8080]} zoom={15} style={{ height: '100%', width: '100%' }}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <LocationPicker 
                  position={form.latitude && form.longitude ? [form.latitude, form.longitude] : null}
                  onLocationSelect={(lat, lng) => setForm(f => ({ ...f, latitude: lat, longitude: lng }))}
                />
                {form.latitude && form.longitude && form.geofenceRadius && (
                  <Circle center={[form.latitude, form.longitude]} radius={form.geofenceRadius} pathOptions={{ color: '#0ea5e9', fillColor: '#0ea5e9', fillOpacity: 0.2 }} />
                )}
              </MapContainer>
              <div className="absolute top-2 right-2 bg-white dark:bg-slate-900 text-xs font-600 px-2 py-1 rounded shadow-md pointer-events-none z-[1000]">Click map to pick</div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {field('latitude',  'Latitude',  'number', { placeholder: '-6.2154', step: '0.000001' })}
              {field('longitude', 'Longitude', 'number', { placeholder: '35.8080', step: '0.000001' })}
            </div>
            <div>
              <label className="block text-xs font-600 text-slate-600 dark:text-slate-400 mb-1">
                Geofence Radius (metres)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="range" min={10} max={500} step={5}
                  value={form.geofenceRadius}
                  onChange={e => setForm(f => ({ ...f, geofenceRadius: parseInt(e.target.value) }))}
                  className="flex-1 accent-brand-500"
                />
                <span className="text-sm font-700 text-brand-500 w-16 text-right">{form.geofenceRadius} m</span>
              </div>
              {errors.geofenceRadius && <p className="text-xs text-red-500 mt-1">{errors.geofenceRadius}</p>}
            </div>
          </div>

          {isEdit && (
            <label className="flex items-center gap-3 cursor-pointer">
              <div
                onClick={() => setForm(f => ({ ...f, isActive: !f.isActive }))}
                className={`w-10 h-5 rounded-full transition-colors ${form.isActive ? 'bg-brand-500' : 'bg-slate-300 dark:bg-slate-600'} relative`}>
                <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${form.isActive ? 'translate-x-5' : ''}`} />
              </div>
              <span className="text-sm text-slate-700 dark:text-slate-300 font-500">Location Active</span>
            </label>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t border-slate-100 dark:border-slate-800">
          <button onClick={onClose} className="flex-1 px-4 py-2 text-sm font-600 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-brand-500 text-white text-sm font-600 rounded-xl hover:bg-brand-600 disabled:opacity-60 transition-colors">
            {saving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
            {isEdit ? 'Save Changes' : 'Add Location'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Assign Bin Modal ──────────────────────────────────────────
function AssignBinModal({ location, allBins, onClose, onAssign, onUnassign }) {
  const assignedIds = (location.assignedBins || []).map(b => b._id || b)
  const [loading, setLoading] = useState(false)

  const handleAssign = async (binId) => {
    setLoading(true)
    try { await onAssign(location._id, binId) } finally { setLoading(false) }
  }
  const handleUnassign = async (binId) => {
    setLoading(true)
    try { await onUnassign(location._id, binId) } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md mx-4 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-700 text-slate-900 dark:text-white flex items-center gap-2">
            <Users size={16} className="text-brand-500" /> Assign Bins to {location.name}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2">
          {allBins.length === 0 && (
            <p className="text-sm text-slate-400 text-center py-8">No bins available</p>
          )}
          {allBins.map(bin => {
            const isAssigned = assignedIds.includes(bin._id)
            const isOnline = bin.isOnline || bin.sensorStatus === 'online'
            return (
              <div key={bin._id} className={`flex items-center gap-3 p-3 rounded-xl border ${isAssigned ? 'border-brand-200 dark:border-brand-800 bg-brand-50 dark:bg-brand-900/10' : 'border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50'}`}>
                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${isOnline ? 'bg-green-400' : 'bg-slate-400'}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-600 text-slate-900 dark:text-white">{bin.name} <span className="text-xs text-slate-400">({bin.binId})</span></p>
                  <p className="text-xs text-slate-400 truncate">Fill: {bin.fillLevel ?? 0}%</p>
                </div>
                <button
                  disabled={loading}
                  onClick={() => isAssigned ? handleUnassign(bin._id) : handleAssign(bin._id)}
                  className={`text-xs font-600 px-3 py-1 rounded-lg transition-colors disabled:opacity-50 ${isAssigned ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-200' : 'bg-brand-100 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 hover:bg-brand-200'}`}>
                  {isAssigned ? 'Unassign' : 'Assign'}
                </button>
              </div>
            )
          })}
        </div>
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800">
          <button onClick={onClose} className="w-full px-4 py-2 text-sm font-600 text-slate-600 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800">
            Done
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Location Card ─────────────────────────────────────────────
function LocationCard({ loc, allBins, onEdit, onDelete, onRefresh }) {
  const [expanded, setExpanded] = useState(false)
  const [showAssign, setShowAssign] = useState(false)

  const assignedBins = loc.assignedBins || []
  const mismatchBins = assignedBins.filter(b => b.locationStatus === 'mismatch')
  const verifiedBins = assignedBins.filter(b => b.locationStatus === 'verified')

  const handleAssign = async (locId, binId) => {
    await locationAPI.assignBin(locId, binId)
    onRefresh()
  }
  const handleUnassign = async (locId, binId) => {
    await locationAPI.unassignBin(locId, binId)
    onRefresh()
  }

  return (
    <div className={`bg-white dark:bg-slate-900 rounded-2xl border ${mismatchBins.length > 0 ? 'border-red-200 dark:border-red-800' : 'border-slate-200 dark:border-slate-800'} overflow-hidden transition-all`}>
      {/* Card Header */}
      <div className="px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${loc.isActive ? 'bg-brand-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
              <Building2 size={18} className="text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-700 text-slate-900 dark:text-white">{loc.name}</h3>
                <span className="text-xs font-600 px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 rounded font-mono">{loc.code}</span>
                {!loc.isActive && <span className="text-xs font-600 px-2 py-0.5 bg-slate-100 text-slate-500 rounded-lg">Inactive</span>}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{loc.zone} {loc.description ? `· ${loc.description}` : ''}</p>
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Navigation size={10} />
                  {loc.latitude?.toFixed(4)}, {loc.longitude?.toFixed(4)}
                </span>
                <span className="text-xs text-brand-500 flex items-center gap-1">
                  <Target size={10} /> {loc.geofenceRadius}m radius
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            <button onClick={() => onEdit(loc)} title="Edit location"
              className="p-2 text-slate-400 hover:text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-900/20 rounded-lg transition-colors">
              <Edit3 size={14} />
            </button>
            <button onClick={() => onDelete(loc)} title="Delete location"
              className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors">
              <Trash2 size={14} />
            </button>
            <button onClick={() => setExpanded(e => !e)} title="Toggle details"
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors">
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>
        </div>

        {/* Summary row */}
        <div className="flex items-center gap-3 mt-3 flex-wrap">
          <span className="text-xs text-slate-500 flex items-center gap-1">
            <Layers size={10} /> {assignedBins.length} bin{assignedBins.length !== 1 ? 's' : ''} assigned
          </span>
          {mismatchBins.length > 0 && (
            <span className="text-xs text-red-500 flex items-center gap-1 font-600">
              <AlertTriangle size={10} /> {mismatchBins.length} mismatch
            </span>
          )}
          {verifiedBins.length > 0 && (
            <span className="text-xs text-green-500 flex items-center gap-1 font-600">
              <CheckCircle size={10} /> {verifiedBins.length} verified
            </span>
          )}
        </div>
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="border-t border-slate-100 dark:border-slate-800 px-5 py-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-700 text-slate-500 dark:text-slate-400 uppercase tracking-wide">Assigned Bins</p>
            <button onClick={() => setShowAssign(true)}
              className="text-xs text-brand-500 font-600 flex items-center gap-1 hover:text-brand-600">
              <Plus size={11} /> Manage Assignments
            </button>
          </div>
          {assignedBins.length === 0 && (
            <p className="text-sm text-slate-400 text-center py-4">No bins assigned to this location yet.</p>
          )}
          <div className="space-y-2">
            {assignedBins.map(bin => {
              const isOnline = bin.isOnline || bin.sensorStatus === 'online'
              return (
                <div key={bin._id || bin} className="flex items-center gap-3 p-2 bg-slate-50 dark:bg-slate-800 rounded-xl">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${isOnline ? 'bg-green-400 animate-pulse' : 'bg-slate-400'}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-600 text-slate-900 dark:text-white">{bin.name || bin.binId || bin}</p>
                    <p className="text-[11px] text-slate-400">{bin.binId} · Fill: {bin.fillLevel ?? '—'}%</p>
                  </div>
                  {bin.locationStatus && <StatusBadge status={bin.locationStatus} />}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Assign Bin modal */}
      {showAssign && (
        <AssignBinModal
          location={loc}
          allBins={allBins}
          onClose={() => { setShowAssign(false); onRefresh() }}
          onAssign={handleAssign}
          onUnassign={handleUnassign}
        />
      )}
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────
export default function LocationManagement({ addToast, backendOnline }) {
  const [locations, setLocations] = useState([])
  const [allBins,   setAllBins]   = useState([])
  const [loading,   setLoading]   = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editLoc,   setEditLoc]   = useState(null)
  const [deleteLoc, setDeleteLoc] = useState(null)
  const [search,    setSearch]    = useState('')
  const [zoneFilter, setZoneFilter] = useState('all')

  const fetchData = useCallback(async () => {
    if (!backendOnline) return
    try {
      const [locRes, binRes] = await Promise.all([
        locationAPI.getAll(),
        binAPI.getAll(),
      ])
      setLocations(locRes.data.data || [])
      setAllBins(binRes.data.data || [])
    } catch (err) {
      addToast?.({ type: 'danger', title: 'Error', text: 'Failed to load locations' })
    } finally {
      setLoading(false)
    }
  }, [backendOnline, addToast])

  useEffect(() => { fetchData() }, [fetchData])

  const handleSave = async (data) => {
    if (editLoc?._id) {
      await locationAPI.update(editLoc._id, data)
      addToast?.({ type: 'success', title: 'Updated', text: `${data.name} updated.` })
    } else {
      await locationAPI.create(data)
      addToast?.({ type: 'success', title: 'Created', text: `${data.name} added.` })
    }
    setEditLoc(null)
    fetchData()
  }

  const handleDelete = async () => {
    if (!deleteLoc) return
    try {
      await locationAPI.remove(deleteLoc._id)
      addToast?.({ type: 'success', title: 'Deleted', text: `${deleteLoc.name} removed.` })
      setDeleteLoc(null)
      fetchData()
    } catch (err) {
      addToast?.({ type: 'danger', title: 'Error', text: err.response?.data?.message || 'Delete failed' })
    }
  }

  const zones = ['all', ...new Set(locations.map(l => l.zone).filter(Boolean))]

  const filtered = locations.filter(loc => {
    const matchSearch = !search || loc.name.toLowerCase().includes(search.toLowerCase()) || loc.code.toLowerCase().includes(search.toLowerCase())
    const matchZone   = zoneFilter === 'all' || loc.zone === zoneFilter
    return matchSearch && matchZone
  })

  const totalMismatch = locations.reduce((acc, l) => acc + (l.assignedBins || []).filter(b => b.locationStatus === 'mismatch').length, 0)

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-800 text-slate-900 dark:text-white flex items-center gap-2">
            <MapPin size={20} className="text-brand-500" /> Location Management
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            University of Dodoma (UDOM) · Define campus locations, geofences, and assign bins
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={fetchData}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors" title="Refresh">
            <RefreshCw size={16} />
          </button>
          <button
            onClick={() => { setEditLoc(null); setShowModal(true) }}
            className="flex items-center gap-2 px-4 py-2 bg-brand-500 text-white text-sm font-600 rounded-xl hover:bg-brand-600 transition-colors shadow-sm shadow-brand-500/30">
            <Plus size={15} /> Add Location
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Locations', value: locations.length,                                        color: 'bg-brand-500',  icon: MapPin },
          { label: 'Active',          value: locations.filter(l => l.isActive).length,               color: 'bg-green-500',  icon: CheckCircle },
          { label: 'Bins Assigned',   value: locations.reduce((a, l) => a + (l.assignedBins?.length || 0), 0), color: 'bg-blue-500', icon: Layers },
          { label: 'Mismatches',      value: totalMismatch,                                           color: totalMismatch > 0 ? 'bg-red-500' : 'bg-slate-400', icon: AlertTriangle },
        ].map(({ label, value, color, icon: Icon }) => (
          <div key={label} className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color} flex-shrink-0`}>
              <Icon size={16} className="text-white" />
            </div>
            <div>
              <p className="text-lg font-800 text-slate-900 dark:text-white leading-none">{value}</p>
              <p className="text-xs text-slate-400 mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Mismatch banner */}
      {totalMismatch > 0 && (
        <div className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-900/20 rounded-2xl border border-red-200 dark:border-red-800">
          <AlertTriangle size={18} className="text-red-500 flex-shrink-0" />
          <div>
            <p className="text-sm font-700 text-red-700 dark:text-red-400">
              {totalMismatch} Location Mismatch{totalMismatch > 1 ? 'es' : ''} Detected
            </p>
            <p className="text-xs text-red-500 mt-0.5">
              One or more bins are reporting GPS coordinates outside their assigned geofence area.
              Check the map view for details.
            </p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <input
          type="text" placeholder="Search locations…" value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 min-w-[200px] px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        <select value={zoneFilter} onChange={e => setZoneFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500">
          {zones.map(z => <option key={z} value={z}>{z === 'all' ? 'All Zones' : z}</option>)}
        </select>
      </div>

      {/* Location grid and Map */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <RefreshCw size={22} className="text-brand-400 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState onAdd={() => setShowModal(true)} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-2 space-y-4 max-h-[600px] overflow-y-auto pr-1">
            {filtered.map(loc => (
              <LocationCard
                key={loc._id}
                loc={loc}
                allBins={allBins}
                onEdit={l => { setEditLoc(l); setShowModal(true) }}
                onDelete={l => setDeleteLoc(l)}
                onRefresh={fetchData}
              />
            ))}
          </div>
          <div className="lg:col-span-3 h-[600px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 relative z-0 shadow-lg">
            <MapContainer 
              center={filtered.length > 0 ? [filtered[0].latitude || -6.2154, filtered[0].longitude || 35.8080] : [-6.2154, 35.8080]} 
              zoom={14} 
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {filtered.map(loc => (
                loc.latitude && loc.longitude && (
                  <React.Fragment key={loc._id}>
                    <Marker position={[loc.latitude, loc.longitude]}>
                      <Popup>
                        <div className="text-center font-sans">
                          <p className="font-800 text-slate-900">{loc.name}</p>
                          <p className="text-xs font-600 text-slate-500">{loc.code} · {loc.zone}</p>
                          <p className="text-xs text-slate-400 mt-1">{loc.assignedBins?.length || 0} bins</p>
                        </div>
                      </Popup>
                    </Marker>
                    <Circle 
                      center={[loc.latitude, loc.longitude]} 
                      radius={loc.geofenceRadius || 50} 
                      pathOptions={{ color: '#10b981', fillColor: '#10b981', fillOpacity: 0.15, weight: 2 }} 
                    />
                  </React.Fragment>
                )
              ))}
            </MapContainer>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <LocationModal
          location={editLoc}
          bins={allBins}
          onClose={() => { setShowModal(false); setEditLoc(null) }}
          onSave={handleSave}
        />
      )}

      {/* Delete confirm modal */}
      {deleteLoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setDeleteLoc(null)} />
          <div className="relative bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-sm w-full mx-4 border border-slate-200 dark:border-slate-700 shadow-2xl">
            <h3 className="text-base font-700 text-slate-900 dark:text-white mb-2">Delete Location?</h3>
            <p className="text-sm text-slate-500 mb-5">
              Are you sure you want to delete <strong>{deleteLoc.name}</strong>? This cannot be undone.
              Assigned bins will be unlinked.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteLoc(null)} className="flex-1 px-4 py-2 text-sm font-600 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
              <button onClick={handleDelete} className="flex-1 px-4 py-2 text-sm font-600 bg-red-500 text-white rounded-xl hover:bg-red-600">Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Offline warning */}
      {!backendOnline && (
        <div className="flex items-center gap-3 p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-2xl border border-yellow-200 dark:border-yellow-800">
          <WifiOff size={18} className="text-yellow-500 flex-shrink-0" />
          <p className="text-sm text-yellow-700 dark:text-yellow-400">
            Backend is offline. Location management is unavailable in offline mode.
          </p>
        </div>
      )}
    </div>
  )
}
