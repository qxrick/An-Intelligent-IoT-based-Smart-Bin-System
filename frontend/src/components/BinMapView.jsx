// ═══════════════════════════════════════════════════════════════
//  BinMapView.jsx — Live GPS Map with Geofence Visualization
//  University of Dodoma (UDOM) Smart Bin System · Group 009
//
//  Uses react-leaflet + Leaflet (already in package.json)
//  Shows:
//    • Current GPS position of each bin (live, from MQTT)
//    • Assigned location centre marker
//    • Geofence circle (blue = assigned, red = mismatch)
//    • Verification status badge on each marker
// ═══════════════════════════════════════════════════════════════
import React, { useState, useEffect, useCallback, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Circle, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  MapPin, Layers, AlertTriangle, CheckCircle, Navigation,
  RefreshCw, WifiOff, Target, Info, Radio,
} from 'lucide-react'
import { locationAPI, binAPI } from '../api/services'
import { getSocket } from '../api/socket'

// ── Fix default Leaflet icon paths (Vite/webpack issue) ──────
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

// ── UDOM Campus centre (CIVE Campus) ──────────────────────────
const UDOM_CENTER = [-6.2175, 35.8150]

// ── Custom SVG marker icons ───────────────────────────────────
const makeBinIcon = (status, fill) => {
  const colors = {
    verified:   '#22c55e',
    mismatch:   '#ef4444',
    unassigned: '#f59e0b',
    unknown:    '#94a3b8',
  }
  const fillColors = fill >= 90 ? '#ef4444' : fill >= 70 ? '#f59e0b' : '#22c55e'
  const border = colors[status] || colors.unknown
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 46" width="36" height="46">
      <filter id="shadow"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity="0.3"/></filter>
      <path fill="${border}" filter="url(#shadow)" d="M18 0C8.06 0 0 8.06 0 18c0 12 18 28 18 28S36 30 36 18C36 8.06 27.94 0 18 0z"/>
      <circle cx="18" cy="18" r="12" fill="white"/>
      <circle cx="18" cy="18" r="9" fill="${fillColors}" opacity="0.85"/>
      <text x="18" y="22" text-anchor="middle" font-size="8" font-weight="bold" fill="white" font-family="system-ui">${Math.round(fill)}%</text>
    </svg>
  `
  return L.divIcon({
    html: svg,
    className: '',
    iconSize: [36, 46],
    iconAnchor: [18, 46],
    popupAnchor: [0, -46],
  })
}

const makeLocationIcon = () => {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="28" height="28">
      <circle cx="14" cy="14" r="13" fill="#6366f1" stroke="white" stroke-width="2" opacity="0.9"/>
      <circle cx="14" cy="14" r="4" fill="white"/>
    </svg>
  `
  return L.divIcon({ html: svg, className: '', iconSize: [28, 28], iconAnchor: [14, 14] })
}

// ── Map auto-fit helper ───────────────────────────────────────
function MapFitter({ points }) {
  const map = useMap()
  useEffect(() => {
    if (points.length === 0) return
    if (points.length === 1) {
      map.setView(points[0], 17)
    } else {
      map.fitBounds(L.latLngBounds(points), { padding: [60, 60] })
    }
  }, [points.length]) // eslint-disable-line
  return null
}

// ── Status badge helper ───────────────────────────────────────
const STATUS = {
  verified:   { color: 'text-green-600', bg: 'bg-green-100', label: '✓ Location Verified' },
  mismatch:   { color: 'text-red-600',   bg: 'bg-red-100',   label: '⚠ Location Mismatch' },
  unassigned: { color: 'text-yellow-600',bg: 'bg-yellow-100',label: '~ Unassigned' },
  unknown:    { color: 'text-slate-500', bg: 'bg-slate-100', label: '? Unknown' },
}

// ── Main Component ────────────────────────────────────────────
export default function BinMapView({ backendOnline, addToast }) {
  const [locations, setLocations] = useState([])
  const [bins,      setBins]      = useState([])
  const [loading,   setLoading]   = useState(true)
  const [showGeofences, setShowGeofences] = useState(true)
  const [showLocations, setShowLocations] = useState(true)
  const [selectedBin,   setSelectedBin]   = useState(null)
  const [locationAlerts, setLocationAlerts] = useState([])

  const fetchData = useCallback(async () => {
    if (!backendOnline) { setLoading(false); return }
    try {
      const [locRes, binRes] = await Promise.all([
        locationAPI.getAll(),
        binAPI.getAll(),
      ])
      setLocations(locRes.data.data || [])
      setBins(binRes.data.data || [])
    } catch {
      addToast?.({ type: 'danger', title: 'Error', text: 'Could not load map data' })
    } finally {
      setLoading(false)
    }
  }, [backendOnline, addToast])

  useEffect(() => { fetchData() }, [fetchData])

  // ── Live socket updates ───────────────────────────────────
  useEffect(() => {
    const socket = getSocket()
    if (!socket) return

    // Real-time bin GPS update
    socket.on('bin_update', (data) => {
      setBins(prev => prev.map(b =>
        b.binId === data.binId
          ? {
              ...b,
              fillLevel:            data.fillLevel    ?? b.fillLevel,
              isOnline:             data.isOnline     ?? b.isOnline,
              locationStatus:       data.locationStatus      ?? b.locationStatus,
              detectedLocationName: data.detectedLocationName ?? b.detectedLocationName,
              locationDistanceM:    data.locationDistanceM    ?? b.locationDistanceM,
              location: {
                ...b.location,
                latitude:  data.location?.latitude  ?? b.location?.latitude,
                longitude: data.location?.longitude ?? b.location?.longitude,
              },
            }
          : b
      ))
    })

    // Location mismatch alert
    socket.on('location_alert', (data) => {
      if (data.status === 'mismatch') {
        const alert = { ...data, id: Date.now() }
        setLocationAlerts(prev => {
          // Avoid duplicate alerts for the same bin in the panel list
          if (prev.some(a => a.binId === data.binId)) return prev
          return [alert, ...prev].slice(0, 5)
        })
      }
    })

    return () => {
      socket.off('bin_update')
      socket.off('location_alert')
    }
  }, [addToast])

  // Bins that have GPS coordinates
  const binsWithGPS = bins.filter(b => b.location?.latitude && b.location?.longitude)

  // All map points for fitBounds
  const allPoints = [
    ...binsWithGPS.map(b => [b.location.latitude, b.location.longitude]),
    ...locations.map(l => [l.latitude, l.longitude]),
  ]

  // Mismatch stats
  const mismatchCount = bins.filter(b => b.locationStatus === 'mismatch').length
  const verifiedCount = bins.filter(b => b.locationStatus === 'verified').length

  return (
    <div className="p-6 space-y-4 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-800 text-slate-900 dark:text-white flex items-center gap-2">
            <Navigation size={20} className="text-brand-500" /> Live Bin Map
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Real-time GPS tracking · University of Dodoma (UDOM) Campus
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowGeofences(v => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-600 rounded-xl border transition-colors ${showGeofences ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20 text-brand-600' : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
            <Target size={12} /> Geofences
          </button>
          <button
            onClick={() => setShowLocations(v => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-600 rounded-xl border transition-colors ${showLocations ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600' : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
            <Layers size={12} /> Locations
          </button>
          <button onClick={fetchData}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors" title="Refresh">
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Bins on Map',  value: binsWithGPS.length, icon: MapPin,       color: 'text-brand-500' },
          { label: 'Verified',     value: verifiedCount,       icon: CheckCircle,  color: 'text-green-500' },
          { label: 'Mismatches',   value: mismatchCount,       icon: AlertTriangle,color: mismatchCount > 0 ? 'text-red-500' : 'text-slate-400' },
          { label: 'UDOM Zones',   value: locations.length,    icon: Target,       color: 'text-indigo-500' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
            <Icon size={18} className={color} />
            <div>
              <p className="text-base font-800 text-slate-900 dark:text-white leading-none">{value}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Location alerts */}
      {locationAlerts.length > 0 && (
        <div className="space-y-2">
          {locationAlerts.map(alert => (
            <div key={alert.id} className="flex items-center gap-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-xl border border-red-200 dark:border-red-800">
              <Radio size={14} className="text-red-500 flex-shrink-0 animate-pulse" />
              <p className="text-sm text-red-700 dark:text-red-400 flex-1">
                <strong>{alert.binName}</strong> detected {alert.distanceM}m from assigned area
                ({alert.nearestLocation || 'unknown location'}) — <strong>Location Mismatch</strong>
              </p>
              <button onClick={() => setLocationAlerts(prev => prev.filter(a => a.id !== alert.id))}
                className="text-red-400 hover:text-red-600 text-xs font-600">Dismiss</button>
            </div>
          ))}
        </div>
      )}

      {/* Map + Panel layout */}
      <div className="flex gap-4 flex-col lg:flex-row">
        {/* Leaflet Map */}
        <div className="flex-1 min-w-0 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-lg" style={{ height: 520 }}>
          {!backendOnline ? (
            <div className="h-full flex items-center justify-center bg-slate-100 dark:bg-slate-800">
              <div className="text-center text-slate-400">
                <WifiOff size={32} className="mx-auto mb-3" />
                <p className="text-sm font-600">Backend offline — map unavailable</p>
              </div>
            </div>
          ) : loading ? (
            <div className="h-full flex items-center justify-center bg-slate-100 dark:bg-slate-800">
              <RefreshCw size={28} className="text-brand-400 animate-spin" />
            </div>
          ) : (
            <MapContainer center={UDOM_CENTER} zoom={16} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {allPoints.length > 0 && <MapFitter points={allPoints} />}

              {/* ── Location centre markers ─────────────── */}
              {showLocations && locations.map(loc => (
                <React.Fragment key={loc._id}>
                  <Marker position={[loc.latitude, loc.longitude]} icon={makeLocationIcon()}>
                    <Tooltip direction="top" offset={[0, -14]} permanent={false}>
                      <span className="text-xs font-600">{loc.name} ({loc.code})</span>
                    </Tooltip>
                    <Popup>
                      <div className="min-w-[180px]">
                        <p className="font-700 text-sm mb-1">{loc.name}</p>
                        <p className="text-xs text-gray-500">{loc.zone}</p>
                        <p className="text-xs mt-1">📍 {loc.latitude?.toFixed(5)}, {loc.longitude?.toFixed(5)}</p>
                        <p className="text-xs">🎯 Geofence: {loc.geofenceRadius}m</p>
                        <p className="text-xs">🗑 Bins: {(loc.assignedBins || []).length}</p>
                      </div>
                    </Popup>
                  </Marker>

                  {/* Geofence circle */}
                  {showGeofences && (
                    <Circle
                      center={[loc.latitude, loc.longitude]}
                      radius={loc.geofenceRadius}
                      pathOptions={{ color: '#6366f1', fillColor: '#6366f1', fillOpacity: 0.05, weight: 1.5, dashArray: '6 4' }}
                    />
                  )}
                </React.Fragment>
              ))}

              {/* ── Bin markers ────────────────────────── */}
              {binsWithGPS.map(bin => {
                const lat = bin.location.latitude
                const lon = bin.location.longitude
                const status = bin.locationStatus || 'unknown'
                const s = STATUS[status] || STATUS.unknown
                const fill = bin.fillLevel ?? 0
                const isOnline = bin.isOnline || bin.sensorStatus === 'online'

                return (
                  <Marker
                    key={bin._id}
                    position={[lat, lon]}
                    icon={makeBinIcon(status, fill)}
                    eventHandlers={{ click: () => setSelectedBin(bin) }}
                  >
                    <Tooltip direction="top" offset={[0, -46]}>
                      <span className="text-xs font-600">{bin.name} · {fill}%</span>
                    </Tooltip>
                    <Popup>
                      <div className="min-w-[200px] space-y-1">
                        <p className="font-700 text-sm">{bin.name} <span className="text-gray-400 font-normal">({bin.binId})</span></p>
                        <span className={`inline-block text-xs font-600 px-2 py-0.5 rounded ${s.bg} ${s.color}`}>{s.label}</span>
                        <div className="text-xs space-y-0.5 pt-1">
                          <p>🔋 Fill: <strong>{fill}%</strong></p>
                          <p>📡 MQTT: <strong>{isOnline ? 'Online' : 'Offline'}</strong></p>
                          <p>📍 GPS: {lat?.toFixed(5)}, {lon?.toFixed(5)}</p>
                          {bin.detectedLocationName && <p>🏫 Detected: <strong>{bin.detectedLocationName}</strong></p>}
                          {bin.locationDistanceM != null && <p>📏 Distance from assigned: <strong>{bin.locationDistanceM}m</strong></p>}
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                )
              })}
            </MapContainer>
          )}
        </div>

        {/* Side panel: bin list */}
        <div className="w-full lg:w-72 flex flex-col gap-3">
          <h3 className="text-sm font-700 text-slate-700 dark:text-slate-300 flex items-center gap-2">
            <Info size={14} /> Bin Status
          </h3>
          <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
            {bins.length === 0 && (
              <p className="text-sm text-slate-400 text-center py-8">No bins found</p>
            )}
            {bins.map(bin => {
              const status = bin.locationStatus || 'unknown'
              const s = STATUS[status] || STATUS.unknown
              const fill = bin.fillLevel ?? 0
              const isOnline = bin.isOnline || bin.sensorStatus === 'online'
              const hasGPS = !!bin.location?.latitude && !!bin.location?.longitude

              return (
                <div key={bin._id}
                  onClick={() => setSelectedBin(bin)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${selectedBin?._id === bin._id ? 'border-brand-400 bg-brand-50 dark:bg-brand-900/10' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-brand-300'}`}>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-700 text-slate-900 dark:text-white truncate">{bin.name}</p>
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${isOnline ? 'bg-green-400 animate-pulse' : 'bg-slate-400'}`} />
                  </div>
                  <p className="text-xs text-slate-400 mb-2">{bin.binId} · Fill {fill}%</p>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[11px] font-600 px-2 py-0.5 rounded ${s.bg} ${s.color}`}>{s.label}</span>
                    {!hasGPS && <span className="text-[11px] text-slate-400 italic">No GPS</span>}
                  </div>
                  {bin.detectedLocationName && (
                    <p className="text-[11px] text-slate-400 mt-1 truncate">
                      Detected: {bin.detectedLocationName}
                      {bin.locationDistanceM != null ? ` (${bin.locationDistanceM}m)` : ''}
                    </p>
                  )}
                </div>
              )
            })}
          </div>

          {/* Legend */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-xs font-700 text-slate-500 uppercase tracking-wide mb-2">Map Legend</p>
            <div className="space-y-1.5">
              {Object.entries(STATUS).map(([key, val]) => (
                <div key={key} className="flex items-center gap-2">
                  <span className={`text-[10px] font-600 px-2 py-0.5 rounded ${val.bg} ${val.color}`}>{val.label}</span>
                </div>
              ))}
              <div className="flex items-center gap-2 pt-1">
                <div className="w-4 h-4 rounded-full bg-indigo-500 opacity-70 flex-shrink-0" />
                <span className="text-[11px] text-slate-500">Assigned location centre</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-0.5 border-t-2 border-dashed border-indigo-400 flex-shrink-0" />
                <span className="text-[11px] text-slate-500">Geofence boundary</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
