import React, { useState, useEffect } from 'react'
import { Trash2, Users, Wifi, WifiOff, AlertTriangle, CheckCircle, Wrench, MapPin, Clock, Lock, Smartphone, Send, XCircle, RefreshCw, Navigation } from 'lucide-react'
import { smsAPI, locationAPI } from '../api/services'
import { MapContainer, TileLayer, Marker, Popup, Circle, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Fix default Leaflet icon paths (Vite/webpack issue)
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const UDOM_CENTER = [-6.2175, 35.8150]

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

function MapFitter({ points }) {
  const map = useMap()
  useEffect(() => {
    if (points.length === 0) return
    if (points.length === 1) {
      map.setView(points[0], 17)
    } else {
      map.fitBounds(L.latLngBounds(points), { padding: [40, 40] })
    }
  }, [points.length]) // eslint-disable-line
  return null
}

const PROJECT_TITLE = 'An Intelligent IoT-based Smart-bin System'
const LOCATION = 'University of Dodoma (UDOM), Dodoma, Tanzania'

function getBinStyle(fill, isLocked) {
  if (isLocked)  return { label:'Locked',      color:'text-slate-600',  bg:'bg-slate-100 dark:bg-slate-700',     border:'border-slate-300 dark:border-slate-600' }
  if (fill >= 90) return { label:'Full',        color:'text-red-500',    bg:'bg-red-50 dark:bg-red-900/20',       border:'border-red-200 dark:border-red-800' }
  if (fill >= 70) return { label:'Nearly Full', color:'text-yellow-600', bg:'bg-yellow-50 dark:bg-yellow-900/20', border:'border-yellow-200 dark:border-yellow-800' }
  if (fill >= 40) return { label:'Half Full',   color:'text-blue-500',   bg:'bg-blue-50 dark:bg-blue-900/20',     border:'border-blue-200 dark:border-blue-800' }
  return               { label:'Empty',         color:'text-brand-500',  bg:'bg-brand-50 dark:bg-brand-900/20',   border:'border-brand-200 dark:border-brand-800' }
}

function FillBar({ fill, isLocked }) {
  const color = isLocked ? 'bg-slate-400' : fill >= 90 ? 'bg-red-500' : fill >= 70 ? 'bg-yellow-400' : 'bg-brand-500'
  return (
    <div className="w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
      <div className={`h-full rounded-full transition-all duration-1000 ${color}`} style={{ width:`${fill}%` }} />
    </div>
  )
}

const StatCard = ({ icon: Icon, label, value, sub, color, alert, onClick }) => (
  <div onClick={onClick}
    className={`bg-white dark:bg-slate-900 rounded-2xl p-5 border ${alert ? 'border-red-300 dark:border-red-700' : 'border-slate-200 dark:border-slate-800'} flex items-start gap-4 card-hover ${onClick ? 'cursor-pointer' : ''}`}>
    <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
      <Icon size={22} className="text-white" />
    </div>
    <div>
      <p className="text-2xl font-700 text-slate-900 dark:text-white">{value}</p>
      <p className="text-sm font-500 text-slate-600 dark:text-slate-300">{label}</p>
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
    </div>
  </div>
)

export default function Dashboard({ bins, collectors, notifications, setActivePage, backendOnline, mqttConnected }) {
  const [smsStats, setSmsStats] = useState(null)
  const [smsGateway, setSmsGateway] = useState(null)
  const [locations, setLocations] = useState([])

  const fullBins         = bins.filter(b => b.fill >= 90).length
  const activeCollectors = collectors.filter(c => c.status === 'Active').length
  const onlineBins       = bins.filter(b => b.isOnline || b.sensorStatus === 'online').length
  const lockedBins       = bins.filter(b => b.isLocked).length
  const pendingMaint     = notifications.filter(n => n.type === 'maintenance' && !n.isResolved).length
  const syncFailed       = bins.filter(b => b.syncStatus === 'failed').length
  const locationMismatch = bins.filter(b => b.locationStatus === 'mismatch').length
  const binsWithGPS      = bins.filter(b => b.locationRaw?.latitude && b.locationRaw?.longitude)

  useEffect(() => {
    if (!backendOnline) return
    Promise.all([smsAPI.getStats(), smsAPI.getGateway(), locationAPI.getAll()]).then(([s, g, l]) => {
      setSmsStats(s.data.data)
      setSmsGateway(g.data.data)
      setLocations(l.data.data || [])
    }).catch(() => {})
  }, [backendOnline])

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">

      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 via-brand-700 to-slate-800 p-8 text-white">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage:'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize:'32px 32px' }} />
        <div className="relative">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className={`w-2 h-2 rounded-full animate-pulse ${backendOnline ? 'bg-green-400' : 'bg-yellow-400'}`} />
                <span className="text-brand-200 text-sm font-500">
                  {backendOnline ? 'System Online' : 'Offline Mode'} · University of Dodoma (UDOM)
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-800 mb-2 leading-tight">{PROJECT_TITLE}</h1>
              <p className="text-brand-200 text-sm max-w-lg">
                Real-time IoT waste bin monitoring with Android SMS Gateway at {LOCATION}.
                3 smart bins across campus using ESP32 and MQTT.
              </p>
            </div>
            <div className="flex flex-col gap-2 text-right flex-shrink-0">
              <div className="bg-white/10 rounded-xl px-4 py-2 backdrop-blur-sm">
                <p className="text-xs text-brand-200">MQTT Status</p>
                <div className="flex items-center gap-2 justify-end mt-1">
                  {(backendOnline && mqttConnected !== false)
                    ? <><Wifi size={14} className="text-green-400" /><span className="text-sm font-700 text-green-400">Connected</span></>
                    : <><WifiOff size={14} className="text-yellow-400" /><span className="text-sm font-700 text-yellow-400">{backendOnline ? 'Disconnected' : 'Offline'}</span></>
                  }
                </div>
              </div>
              <div className="bg-white/10 rounded-xl px-4 py-2 backdrop-blur-sm">
                <p className="text-xs text-brand-200">SMS Gateway</p>
                <div className="flex items-center gap-2 justify-end mt-1">
                  {smsGateway?.isEnabled
                    ? <><Smartphone size={14} className="text-green-400" /><span className="text-sm font-700 text-green-400">Active</span></>
                    : <><Smartphone size={14} className="text-slate-400" /><span className="text-sm font-700 text-slate-400">Disabled</span></>
                  }
                </div>
              </div>
              <div className="bg-white/10 rounded-xl px-4 py-2 backdrop-blur-sm">
                <p className="text-xs text-brand-200">Devices Online</p>
                <p className="text-sm font-700">{onlineBins} / {bins.length}</p>
              </div>
            </div>
          </div>
          <div className="flex gap-3 mt-6 flex-wrap">
            <button onClick={() => setActivePage('operations', 'monitoring')} className="px-4 py-2 bg-white text-brand-700 font-600 text-sm rounded-xl hover:bg-brand-50 transition-colors">
              View Bins
            </button>
            <button onClick={() => setActivePage('operations', 'map')} className="px-4 py-2 bg-white/10 text-white font-600 text-sm rounded-xl hover:bg-white/20 transition-colors border border-white/20">
              📍 Live Map
            </button>
            <button onClick={() => setActivePage('communications', 'sms')} className="px-4 py-2 bg-white/10 text-white font-600 text-sm rounded-xl hover:bg-white/20 transition-colors border border-white/20">
              SMS Gateway
            </button>
            <button onClick={() => setActivePage('analytics')} className="px-4 py-2 bg-white/10 text-white font-600 text-sm rounded-xl hover:bg-white/20 transition-colors border border-white/20">
              View Reports
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Trash2}        label="Total Bins"           value={bins.length}        sub="At UDOM campus"                  color="bg-brand-500" />
        <StatCard icon={Users}         label="Active Collectors"    value={activeCollectors}   sub={`of ${collectors.length} total`} color="bg-blue-500" />
        <StatCard icon={Wifi}          label="Connected Devices"    value={onlineBins}         sub="MQTT online"                     color={onlineBins > 0 ? 'bg-green-500' : 'bg-slate-400'} />
        <StatCard icon={AlertTriangle} label="Full Bin Alerts"      value={fullBins}           sub="Require collection"              color="bg-red-500" alert={fullBins > 0} />
        <StatCard icon={Wrench}        label="Maintenance Requests" value={pendingMaint}       sub="Pending"                         color="bg-orange-500" />
        <StatCard icon={Lock}          label="Locked Bins"          value={lockedBins}         sub="Admin locked"                    color="bg-slate-500" />
        <StatCard icon={Navigation}    label="Location Mismatches"  value={locationMismatch}   sub="GPS out of zone"                 color={locationMismatch > 0 ? 'bg-red-600' : 'bg-green-500'} alert={locationMismatch > 0}
          onClick={() => setActivePage('operations', 'map')} />
        <StatCard icon={MapPin}        label="UDOM Locations"       value="8+"                 sub="Campus geofences"                color="bg-indigo-500"
          onClick={() => setActivePage('operations', 'locations')} />
      </div>

      {/* SMS Gateway Status Widget */}
      {(smsStats || !backendOnline) && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-700 text-slate-900 dark:text-white flex items-center gap-2">
              <Smartphone size={16} className="text-brand-500" /> SMS Gateway Status
            </h2>
            <button onClick={() => setActivePage('communications', 'sms')}
              className="text-xs text-brand-500 hover:text-brand-600 font-500 flex items-center gap-1">
              Manage <RefreshCw size={11} />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3 text-center">
              <p className="text-xl font-700 text-slate-900 dark:text-white">{smsStats?.sent || 0}</p>
              <p className="text-xs text-green-600 dark:text-green-400 font-500 flex items-center justify-center gap-1 mt-0.5">
                <Send size={10} /> Total Sent
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3 text-center">
              <p className="text-xl font-700 text-red-600 dark:text-red-400">{smsStats?.failed || 0}</p>
              <p className="text-xs text-slate-500 font-500 flex items-center justify-center gap-1 mt-0.5">
                <XCircle size={10} /> Failed
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3 text-center col-span-2">
              <p className="text-xs text-slate-400 mb-1">Last SMS Sent To</p>
              <p className="text-sm font-600 text-slate-900 dark:text-white truncate">
                {smsStats?.lastSms ? `${smsStats.lastSms.collectorName} · ${new Date(smsStats.lastSms.sentAt).toLocaleString('en-TZ', { timeZone:'Africa/Dar_es_Salaam', dateStyle:'short', timeStyle:'short' })}` : '— No SMS sent yet —'}
              </p>
            </div>
          </div>
          {/* Gateway config line */}
          {smsGateway && (
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="font-mono text-slate-400">
                http://{smsGateway.gatewayIp}:{smsGateway.gatewayPort}{smsGateway.endpoint}
              </span>
              <span className={`px-2 py-0.5 rounded-lg font-600 ${
                smsGateway.lastTestStatus === 'success' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' :
                smsGateway.lastTestStatus === 'failed'  ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' :
                'bg-slate-100 dark:bg-slate-700 text-slate-500'
              }`}>
                {smsGateway.lastTestStatus === 'success' ? 'Online' : smsGateway.lastTestStatus === 'failed' ? 'Error' : 'Not Tested'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Sync + MQTT Status Widgets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-700 text-slate-900 dark:text-white flex items-center gap-2 mb-3">
            <Wifi size={15} className="text-brand-500" /> MQTT Status
          </h3>
          <div className="space-y-2">
            {bins.map(b => {
              const online = b.isOnline || b.sensorStatus === 'online'
              return (
                <div key={b.id} className="flex items-center justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-400">
                    {b.name} <span className="text-xs text-slate-400 font-mono">({b.clientId || b.mac})</span>
                  </span>
                  <span className={`flex items-center gap-1 font-600 text-xs ${online ? 'text-green-500' : 'text-red-400'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${online ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
                    {online ? 'Connected' : 'Disconnected'}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-700 text-slate-900 dark:text-white flex items-center gap-2 mb-3">
            <RefreshCw size={15} className="text-brand-500" /> Sync Status
          </h3>
          <div className="space-y-2">
            {bins.map(b => {
              const online  = b.isOnline || b.sensorStatus === 'online'
              const derived = online ? 'synced' : (b.syncStatus === 'disconnected' ? 'disconnected' : 'waiting')
              return (
                <div key={b.id} className="flex items-center justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-400">
                    {b.name} <span className="text-xs text-slate-400 font-mono">({b.clientId || b.mac})</span>
                  </span>
                  <span className={`font-600 text-xs px-2 py-0.5 rounded-lg ${
                    derived === 'synced'       ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' :
                    derived === 'disconnected' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' :
                    'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400'
                  }`}>
                    {derived === 'synced' ? 'Connected' : derived === 'disconnected' ? 'Disconnected' : 'Waiting'}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Live Map & Bin Status Split Layout */}
      <div>
        <h2 className="text-xs font-700 text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Live GPS Tracking & Status</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Leaflet Map Card (2/3 width on large screens) */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col min-h-[400px]">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-700 text-slate-900 dark:text-white flex items-center gap-2 text-sm">
                <Navigation size={14} className="text-brand-500" /> Interactive Geofence Map
              </h3>
              <button onClick={() => setActivePage('map')} className="text-xs text-brand-500 hover:text-brand-600 font-500">Full Map View</button>
            </div>
            <div className="flex-1 relative min-h-[350px]">
              {!backendOnline ? (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-50 dark:bg-slate-800/50">
                  <div className="text-center text-slate-400">
                    <WifiOff size={28} className="mx-auto mb-2" />
                    <p className="text-xs font-600">Offline Mode — Map Unavailable</p>
                  </div>
                </div>
              ) : (
                <MapContainer center={UDOM_CENTER} zoom={16} style={{ height: '100%', width: '100%', minHeight: '350px' }}>
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  {/* Auto-fit bounds */}
                  {(binsWithGPS.length > 0 || locations.length > 0) && (
                    <MapFitter points={[
                      ...binsWithGPS.map(b => [b.locationRaw.latitude, b.locationRaw.longitude]),
                      ...locations.map(l => [l.latitude, l.longitude])
                    ]} />
                  )}

                  {/* Geofence areas */}
                  {locations.map(loc => (
                    <React.Fragment key={loc._id}>
                      <Marker position={[loc.latitude, loc.longitude]} icon={makeLocationIcon()}>
                        <Popup>
                          <div className="min-w-[150px] text-xs">
                            <p className="font-700">{loc.name}</p>
                            <p className="text-slate-500">{loc.zone}</p>
                            <p className="mt-1">🎯 Radius: {loc.geofenceRadius}m</p>
                          </div>
                        </Popup>
                      </Marker>
                      <Circle
                        center={[loc.latitude, loc.longitude]}
                        radius={loc.geofenceRadius}
                        pathOptions={{ color: '#6366f1', fillColor: '#6366f1', fillOpacity: 0.03, weight: 1, dashArray: '4 4' }}
                      />
                    </React.Fragment>
                  ))}

                  {/* Bins */}
                  {binsWithGPS.map(bin => {
                    const lat = bin.locationRaw.latitude
                    const lon = bin.locationRaw.longitude
                    const fill = bin.fill ?? 0
                    const isOnline = bin.isOnline || bin.sensorStatus === 'online'
                    const statusColors = {
                      verified:   'text-green-600 bg-green-100',
                      mismatch:   'text-red-600 bg-red-100',
                      unassigned: 'text-yellow-600 bg-yellow-100',
                      unknown:    'text-slate-500 bg-slate-100',
                    }
                    const s = statusColors[bin.locationStatus] || statusColors.unknown

                    return (
                      <Marker key={bin.id} position={[lat, lon]} icon={makeBinIcon(bin.locationStatus, fill)}>
                        <Popup>
                          <div className="min-w-[180px] text-xs space-y-1">
                            <p className="font-700">{bin.name} ({bin.id})</p>
                            <span className={`inline-block font-600 px-1.5 py-0.5 rounded text-[10px] ${s}`}>{bin.locationStatus?.toUpperCase() || 'UNKNOWN'}</span>
                            <div className="pt-1 space-y-0.5">
                              <p>🔋 Fill Level: <strong>{Math.round(fill)}%</strong></p>
                              <p>📡 Connection: <strong>{isOnline ? 'Online' : 'Offline'}</strong></p>
                              {bin.clientId && <p>🆔 Client ID: <strong className="font-mono">{bin.clientId}</strong></p>}
                              {bin.detectedLocationName && <p>🏫 Nearest: <strong>{bin.detectedLocationName}</strong></p>}
                              {bin.locationDistanceM != null && <p>📏 Dist: <strong>{bin.locationDistanceM}m</strong></p>}
                            </div>
                          </div>
                        </Popup>
                      </Marker>
                    )
                  })}
                </MapContainer>
              )}
            </div>
          </div>

          {/* Live Bin Overview cards (1/3 width on large screens) */}
          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
            {bins.map(bin => {
              const style = getBinStyle(bin.fill, bin.isLocked)
              const isOnline = bin.isOnline || bin.sensorStatus === 'online'
              return (
                <div
                  key={bin.id || bin.binId}
                  className={`bg-white dark:bg-slate-900 rounded-2xl p-4 border ${style.border} card-hover cursor-pointer`}
                  onClick={() => setActivePage('bins')}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {bin.isLocked && <Lock size={12} className="text-slate-500" />}
                        <h3 className="font-700 text-sm text-slate-900 dark:text-white truncate">{bin.name}</h3>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5 truncate">
                        <MapPin size={9} />
                        <span>{bin.detectedLocationName || bin.location || 'UDOM Campus'}</span>
                      </div>
                      {/* Location status badge */}
                      {bin.locationStatus && bin.locationStatus !== 'unknown' && (
                        <div className={`inline-flex items-center gap-0.5 mt-1 px-1.5 py-0.5 rounded text-[8px] font-700 ${
                          bin.locationStatus === 'verified'   ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' :
                          bin.locationStatus === 'mismatch'   ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' :
                          'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700'
                        }`}>
                          <Navigation size={6} />
                          {bin.locationStatus === 'verified' ? 'Verified' :
                           bin.locationStatus === 'mismatch' ? `Mismatch ${bin.locationDistanceM ?? 0}m` : 'Unassigned'}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <span className={`text-[9px] font-700 px-1.5 py-0.5 rounded ${style.bg} ${style.color}`}>
                        {bin.isLocked ? 'LOCKED' : style.label.toUpperCase()}
                      </span>
                      <span className={`text-[8px] font-600 flex items-center gap-0.5 ${isOnline ? 'text-green-500' : 'text-slate-400'}`}>
                        <span className={`w-1 h-1 rounded-full ${isOnline ? 'bg-green-400 animate-pulse' : 'bg-slate-300'}`} />
                        {isOnline ? 'Online' : 'Offline'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-end justify-between mb-1.5">
                    <span className="text-2xl font-800 text-slate-900 dark:text-white leading-none">
                      {Math.round(bin.fill)}<span className="text-xs font-400 text-slate-400">%</span>
                    </span>
                    <span className="text-[10px] text-slate-400">{bin.lastUpdated ? new Date(bin.lastUpdated).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }) : '—'}</span>
                  </div>
                  <FillBar fill={bin.fill} isLocked={bin.isLocked} />
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Alerts + Collectors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-700 text-slate-900 dark:text-white">Recent Alerts</h2>
            <button onClick={() => setActivePage('notifications')} className="text-xs text-brand-500 hover:text-brand-600 font-500">View all</button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {notifications.slice(0, 5).map((n, i) => (
              <div key={n._id || n.id || i} className={`px-5 py-3 flex items-start gap-3 ${!n.isRead && !n.read ? 'bg-brand-50/50 dark:bg-brand-900/10' : ''}`}>
                <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${n.severity === 'critical' || n.type === 'danger' ? 'bg-red-500' : n.severity === 'high' ? 'bg-orange-400' : 'bg-yellow-400'} ${!n.isRead && !n.read ? 'animate-pulse' : ''}`} />
                <div className="min-w-0">
                  <p className="text-sm font-600 text-slate-900 dark:text-white truncate">{n.title}</p>
                  <p className="text-xs text-slate-400 truncate">{n.message || n.text}</p>
                </div>
              </div>
            ))}
            {notifications.length === 0 && (
              <div className="px-5 py-8 text-center text-slate-400 text-sm">
                <CheckCircle size={28} className="mx-auto mb-2 text-brand-400" />
                <p>All clear — no alerts</p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-700 text-slate-900 dark:text-white">Garbage Collectors</h2>
            <button onClick={() => setActivePage('collectors')} className="text-xs text-brand-500 hover:text-brand-600 font-500">Manage</button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {collectors.map((c, i) => (
              <div key={c._id || c.id || i} className="px-5 py-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white text-xs font-700 flex-shrink-0">
                  {c.name?.charAt(0) || '?'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-600 text-slate-900 dark:text-white truncate">{c.name}</p>
                  <p className="text-xs text-slate-400 truncate">{c.area || c.assignedArea} · {c.phone}</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-600 ${c.status === 'Active' || c.status === 'active' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : 'bg-slate-100 dark:bg-slate-700 text-slate-500'}`}>
                  {c.status === 'active' ? 'Active' : c.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer info */}
      <div className="text-center text-xs text-slate-400 dark:text-slate-600 py-2">
        {PROJECT_TITLE} · {LOCATION} · Group 009
      </div>
    </div>
  )
}
