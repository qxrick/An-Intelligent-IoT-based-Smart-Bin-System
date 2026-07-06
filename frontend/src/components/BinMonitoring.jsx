import React, { useState } from 'react'
import { MapPin, Clock, Search, Eye, RefreshCw, Loader2, Wifi, WifiOff, Lock, Unlock, AlertTriangle, CheckCircle, Activity, RotateCcw, Navigation, Target } from 'lucide-react'
import { binAPI } from '../api/services'

const LOCK_REASONS = ['Maintenance', 'Full Capacity', 'Sensor Issue', 'Cleaning in Progress', 'Security Reason', 'Custom Reason']

function getBinStyle(fill, isLocked) {
  if (isLocked)   return { label:'Locked',       bar:'bg-slate-400',                               badge:'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300', dot:'bg-slate-400' }
  if (fill >= 90) return { label:'Full',          bar:'bg-gradient-to-r from-red-500 to-red-400',   badge:'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400',       dot:'bg-red-500' }
  if (fill >= 70) return { label:'Nearly Full',   bar:'bg-gradient-to-r from-yellow-500 to-amber-400', badge:'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400', dot:'bg-yellow-400' }
  if (fill >= 40) return { label:'Half Full',     bar:'bg-gradient-to-r from-blue-500 to-blue-400',badge:'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',     dot:'bg-blue-400' }
  return               { label:'Empty',           bar:'bg-gradient-to-r from-brand-500 to-brand-400',badge:'bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-400',dot:'bg-brand-400' }
}

function BinVisual({ fill, isLocked }) {
  const color = isLocked ? '#94a3b8' : fill >= 90 ? '#ef4444' : fill >= 70 ? '#facc15' : '#0db67e'
  return (
    <div className="relative w-20 h-24 flex-shrink-0">
      <svg viewBox="0 0 80 96" className="absolute inset-0 w-full h-full">
        <rect x="8" y="16" width="64" height="74" rx="6" fill="#e2e8f0" />
        <clipPath id={`clip-${Math.round(fill)}-${isLocked}`}>
          <rect x="8" y={16 + 74*(1-fill/100)} width="64" height={74*fill/100} rx="2" />
        </clipPath>
        <rect x="8" y="16" width="64" height="74" rx="6" fill={color} opacity="0.75" clipPath={`url(#clip-${Math.round(fill)}-${isLocked})`} />
        <rect x="4" y="8" width="72" height="12" rx="4" fill="#cbd5e1" />
        <rect x="32" y="2" width="16" height="8" rx="4" fill="#94a3b8" />
        <line x1="8" y1="50" x2="72" y2="50" stroke="white" strokeWidth="0.5" opacity="0.3" />
        <line x1="8" y1="68" x2="72" y2="68" stroke="white" strokeWidth="0.5" opacity="0.3" />
      </svg>
      {fill >= 90 && !isLocked && (
        <div className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center animate-bounce">
          <span className="text-white text-[8px] font-700">!</span>
        </div>
      )}
      {isLocked && (
        <div className="absolute -top-1 -right-1 w-5 h-5 bg-slate-600 rounded-full flex items-center justify-center">
          <Lock size={10} className="text-white" />
        </div>
      )}
    </div>
  )
}

// ── Lock Modal ────────────────────────────────────────────────
function LockModal({ bin, onClose, onLock, saving }) {
  const [reason, setReason] = useState('')
  const [custom, setCustom] = useState('')

  const handleLock = () => {
    const finalReason = reason === 'Custom Reason' ? custom : reason
    if (!finalReason) { alert('Please select a lock reason'); return }
    onLock(bin.id || bin.binId, reason, custom)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-sm w-full p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-xl flex items-center justify-center">
            <Lock size={20} className="text-red-600" />
          </div>
          <div>
            <h3 className="font-700 text-slate-900 dark:text-white">Lock {bin.name}</h3>
            <p className="text-xs text-slate-400">{bin.location || 'UDOM Campus'}</p>
          </div>
        </div>

        <div className="space-y-3 mb-5">
          <label className="block text-xs font-600 text-slate-500 mb-2">Select Lock Reason *</label>
          <div className="grid grid-cols-2 gap-2">
            {LOCK_REASONS.map(r => (
              <button key={r} onClick={() => setReason(r)}
                className={`text-left px-3 py-2 rounded-xl text-xs font-500 border transition-all ${reason === r ? 'bg-red-500 text-white border-red-500' : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-red-300 hover:bg-red-50 dark:hover:bg-red-900/20'}`}>
                {r}
              </button>
            ))}
          </div>
          {reason === 'Custom Reason' && (
            <input value={custom} onChange={e => setCustom(e.target.value)} placeholder="Describe the reason…"
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-red-400" />
          )}
        </div>

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-600 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">Cancel</button>
          <button onClick={handleLock} disabled={saving || !reason}
            className="flex-1 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white font-600 text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Lock size={15} />}
            Lock Bin
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Detail Modal (no temp/gas/battery) ───────────────────────
function DetailModal({ bin, onClose }) {
  const style    = getBinStyle(bin.fill, bin.isLocked)
  const isOnline = bin.isOnline || bin.sensorStatus === 'online'
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-md w-full p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 className="text-xl font-700 text-slate-900 dark:text-white">{bin.name}</h2>
            <div className="flex items-center gap-1 text-sm text-slate-400 mt-0.5"><MapPin size={13} />{bin.detectedLocationName || bin.location || 'UDOM Campus'}</div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-2xl leading-none">×</button>
        </div>

        <div className="flex items-center gap-6 mb-6">
          <BinVisual fill={bin.fill} isLocked={bin.isLocked} />
          <div className="flex-1 space-y-3">
            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1">
                <span>Fill Level</span><span className="font-700 text-slate-900 dark:text-white">{Math.round(bin.fill)}%</span>
              </div>
              <div className="h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${style.bar} transition-all duration-1000`} style={{ width:`${bin.fill}%` }} />
              </div>
            </div>
            <span className={`inline-flex items-center gap-1.5 text-xs font-600 px-2.5 py-1 rounded-lg ${style.badge}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
              {bin.isLocked ? 'LOCKED' : style.label}
            </span>
          </div>
        </div>

        {/* Device connectivity panel */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {[
            { label:'MQTT Status',   value: isOnline ? 'Connected' : 'Disconnected',                                                          icon: isOnline ? Wifi : WifiOff, color: isOnline ? 'text-brand-500' : 'text-red-500' },
            { label:'Device Status', value: isOnline ? 'Online'    : 'Offline',                                                               icon: Activity,  color: isOnline ? 'text-brand-500' : 'text-slate-400' },
            { label:'Sync Status',   value: isOnline ? 'Connected' : (bin.syncStatus === 'disconnected' ? 'Disconnected' : 'Waiting'),        icon: RotateCcw, color: isOnline ? 'text-brand-500' : (bin.syncStatus === 'disconnected' ? 'text-red-500' : 'text-yellow-500') },
            { label:'Last Updated',  value: bin.lastUpdated ? new Date(bin.lastUpdated).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }) : '—', icon: Clock, color: 'text-slate-400' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3">
              <div className={`flex items-center gap-1.5 mb-1 ${color}`}><Icon size={14} /><span className="text-xs font-500 text-slate-500">{label}</span></div>
              <p className={`text-sm font-700 ${color}`}>{value}</p>
            </div>
          ))}
        </div>

        {bin.isLocked && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-3 mb-4">
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <Lock size={14} />
              <p className="text-sm font-600">Bin is Locked</p>
            </div>
            <p className="text-xs text-red-500 mt-1">Reason: {bin.lockReason}</p>
            {bin.lockedByName && <p className="text-xs text-red-400 mt-0.5">Locked by: {bin.lockedByName}</p>}
          </div>
        )}

        {bin.mac && (
          <p className="text-[10px] text-slate-400 font-mono text-center">MAC: {bin.mac}</p>
        )}

        <button onClick={onClose} className="mt-4 w-full py-2 rounded-xl bg-brand-500 text-white font-600 text-sm hover:bg-brand-600 transition-colors">Close</button>
      </div>
    </div>
  )
}

export default function BinMonitoring({ bins, setBins, addToast, addNotification, backendOnline, mqttConnected }) {
  const [search,      setSearch]      = useState('')
  const [filter,      setFilter]      = useState('all')
  const [selectedBin, setSelectedBin] = useState(null)
  const [lockBin,     setLockBin]     = useState(null)
  const [refreshing,  setRefreshing]  = useState(false)
  const [saving,      setSaving]      = useState(false)

  const normBin = (b) => ({
    _id: b._id, id: b.binId, binId: b.binId, name: b.name, mac: b.mac,
    location: b.location?.address || b.location?.building || 'UDOM Campus',
    locationRaw: b.location,
    locationStatus:       b.locationStatus       || 'unknown',
    detectedLocationName: b.detectedLocationName || '',
    detectedLocationCode: b.detectedLocationCode || '',
    locationDistanceM:    b.locationDistanceM    ?? 0,
    locationCheckedAt:    b.locationCheckedAt,
    fill: b.fillLevel ?? 0, isLocked: b.isLocked ?? false,
    lockReason: b.lockReason || '', lockedByName: b.lockedByName || '',
    status: b.binStatus, sensorStatus: b.sensorStatus,
    isOnline: b.isOnline ?? false, syncStatus: b.syncStatus || 'waiting',
    lastUpdated: b.lastUpdated ? new Date(b.lastUpdated) : new Date(),
    lastMqttSeen: b.lastMqttSeen ? new Date(b.lastMqttSeen) : null,
    mqttStatus: b.mqttStatus, namedLocations: b.namedLocations || [],
  })

  const handleRefresh = async () => {
    if (!backendOnline) { addToast({ type:'warning', title:'Offline', text:'Backend not connected' }); return }
    setRefreshing(true)
    try {
      const res = await binAPI.getAll()
      setBins(res.data.data.map(normBin))
      addToast({ type:'success', title:'Refreshed', text:'Bin data updated from server' })
    } catch { addToast({ type:'danger', title:'Error', text:'Could not refresh bin data' }) }
    finally { setRefreshing(false) }
  }

  const handleLock = async (binId, reason, customReason) => {
    setSaving(true)
    try {
      const finalReason = reason === 'Custom Reason' ? customReason : reason
      const res = await binAPI.lock(binId, finalReason)
      setBins(prev => prev.map(b => (b.id === binId || b.binId === binId) ? normBin(res.data.data) : b))
      addToast({ type:'warning', title:'Bin Locked', text:`${lockBin.name} locked — ${finalReason}` })
      setLockBin(null)
    } catch (err) {
      addToast({ type:'danger', title:'Lock failed', text: err.response?.data?.message || 'Could not lock bin' })
    } finally { setSaving(false) }
  }

  const handleUnlock = async (bin) => {
    if (!window.confirm(`Unlock ${bin.name}?`)) return
    try {
      const res = await binAPI.unlock(bin.id || bin.binId)
      setBins(prev => prev.map(b => (b.id === bin.id || b.binId === bin.id) ? normBin(res.data.data) : b))
      addToast({ type:'success', title:'Bin Unlocked', text:`${bin.name} is now available` })
    } catch (err) {
      addToast({ type:'danger', title:'Unlock failed', text: err.response?.data?.message || 'Could not unlock bin' })
    }
  }

  const filtered = bins.filter(b => {
    const matchSearch = (b.name||'').toLowerCase().includes(search.toLowerCase()) || (b.location||'').toLowerCase().includes(search.toLowerCase())
    const matchFilter = filter === 'all'
      || (filter === 'full'      && (b.fill||0) >= 90)
      || (filter === 'warning'   && (b.fill||0) >= 70 && (b.fill||0) < 90)
      || (filter === 'ok'        && (b.fill||0) < 70 && !b.isLocked)
      || (filter === 'locked'    && b.isLocked)
      || (filter === 'offline'   && !b.isOnline)
      || (filter === 'mismatch'  && b.locationStatus === 'mismatch')
    return matchSearch && matchFilter
  })

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-700 text-slate-900 dark:text-white">Bin Monitoring</h1>
          <p className="text-sm text-slate-500">University of Dodoma (UDOM) · {backendOnline ? 'Live MQTT data' : 'Offline simulation'}</p>
        </div>
        <div className="ml-auto flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
            <Search size={15} className="text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search bins…" className="bg-transparent text-sm text-slate-900 dark:text-white outline-none w-32" />
          </div>
          <div className="flex gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1">
            {['all','ok','warning','full','locked','offline','mismatch'].map(f => (
              <button key={f} onClick={() => setFilter(f)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-600 capitalize transition-colors ${
                  filter === f ? (f === 'mismatch' ? 'bg-red-500 text-white' : 'bg-brand-500 text-white') : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}>
                {f === 'mismatch' ? '⚠ Mismatch' : f}
              </button>
            ))}
          </div>
          <button onClick={handleRefresh} disabled={refreshing} className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50">
            {refreshing ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Refresh
          </button>
        </div>
      </div>

      {/* Bin Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {filtered.map(bin => {
          const style    = getBinStyle(bin.fill, bin.isLocked)
          const isOnline = bin.isOnline || bin.sensorStatus === 'online'
          return (
            <div key={bin.id || bin.binId}
              className={`bg-white dark:bg-slate-900 rounded-2xl border p-5 card-hover
                ${bin.isLocked ? 'border-slate-300 dark:border-slate-600' : bin.fill >= 90 ? 'border-red-300 dark:border-red-800 bin-full-alert' : 'border-slate-200 dark:border-slate-800'}`}>

              {/* Card header */}
              <div className="flex items-start justify-between mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${style.dot} ${bin.fill >= 90 && !bin.isLocked ? 'animate-pulse' : ''}`} />
                    <h3 className="font-700 text-slate-900 dark:text-white text-lg">{bin.name}</h3>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-slate-400 mt-0.5">
                    <MapPin size={11} /><span>{bin.detectedLocationName || bin.location || 'UDOM Campus'}</span>
                  </div>
                  {/* Location status badge */}
                  {bin.locationStatus && bin.locationStatus !== 'unknown' && (
                    <div className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-lg text-[10px] font-600 ${
                      bin.locationStatus === 'verified'   ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' :
                      bin.locationStatus === 'mismatch'   ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' :
                      bin.locationStatus === 'unassigned' ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400' :
                      'bg-slate-100 dark:bg-slate-700 text-slate-500'
                    }`}>
                      <Navigation size={8} />
                      {bin.locationStatus === 'verified'   ? 'Location Verified' :
                       bin.locationStatus === 'mismatch'   ? `Mismatch (${bin.locationDistanceM}m off)` :
                       bin.locationStatus === 'unassigned' ? 'Unassigned' : 'Unknown'}
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className={`text-xs font-600 px-2.5 py-1 rounded-lg ${style.badge}`}>
                    {bin.isLocked ? 'LOCKED' : style.label}
                  </span>
                  <span className={`text-[10px] flex items-center gap-1 font-500 ${isOnline ? 'text-brand-500' : 'text-slate-400'}`}>
                    {isOnline ? <Wifi size={9} /> : <WifiOff size={9} />}
                    {isOnline ? 'Online' : 'Offline'}
                  </span>
                </div>
              </div>

              {/* Fill visual */}
              <div className="flex items-center gap-5 mb-5">
                <BinVisual fill={bin.fill} isLocked={bin.isLocked} />
                <div className="flex-1">
                  <div className="text-4xl font-800 text-slate-900 dark:text-white mb-2">
                    {Math.round(bin.fill)}<span className="text-xl font-400 text-slate-400">%</span>
                  </div>
                  <div className="h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${style.bar} animate-fill-bar`} style={{ width:`${bin.fill}%` }} />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                    <span>0%</span><span>50%</span><span>100%</span>
                  </div>
                </div>
              </div>

              {/* Connectivity info — no temp/gas/battery */}
              <div className="grid grid-cols-2 gap-2 mb-4">
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 rounded-xl p-2.5">
                  {isOnline ? <Wifi size={14} className="text-brand-500" /> : <WifiOff size={14} className="text-slate-400" />}
                  <div>
                    <p className="text-[10px] text-slate-400">MQTT</p>
                    <p className={`text-xs font-700 ${isOnline ? 'text-brand-500' : 'text-slate-500'}`}>{isOnline ? 'Connected' : 'Offline'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 rounded-xl p-2.5">
                  <Activity size={14} className={isOnline ? 'text-brand-500' : (bin.syncStatus === 'disconnected' ? 'text-red-500' : 'text-yellow-500')} />
                  <div>
                    <p className="text-[10px] text-slate-400">Sync</p>
                    <p className={`text-xs font-700 ${isOnline ? 'text-brand-500' : (bin.syncStatus === 'disconnected' ? 'text-red-500' : 'text-yellow-600')}`}>
                      {isOnline ? 'Connected' : (bin.syncStatus === 'disconnected' ? 'Disconnected' : 'Waiting')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 rounded-xl p-2.5">
                  <Clock size={14} className="text-slate-400" />
                  <div>
                    <p className="text-[10px] text-slate-400">Updated</p>
                    <p className="text-xs font-700 text-slate-900 dark:text-white">
                      {bin.lastUpdated ? (bin.lastUpdated instanceof Date ? bin.lastUpdated : new Date(bin.lastUpdated)).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }) : '—'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 rounded-xl p-2.5">
                  {bin.isLocked ? <Lock size={14} className="text-red-500" /> : <CheckCircle size={14} className="text-brand-500" />}
                  <div>
                    <p className="text-[10px] text-slate-400">Lock</p>
                    <p className={`text-xs font-700 ${bin.isLocked ? 'text-red-500' : 'text-brand-500'}`}>
                      {bin.isLocked ? 'Locked' : 'Available'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Alert banners */}
              {bin.fill >= 90 && !bin.isLocked && (
                <div className="mb-2 flex items-center gap-2 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">
                  <AlertTriangle size={12} className="animate-bounce flex-shrink-0" />
                  Bin is FULL — immediate collection required
                </div>
              )}
              {bin.isLocked && (
                <div className="mb-2 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-lg">
                  <Lock size={12} className="flex-shrink-0" />
                  <span>Locked: {bin.lockReason || 'By admin'}</span>
                </div>
              )}
              {bin.locationStatus === 'mismatch' && (
                <div className="mb-2 flex items-center gap-2 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg border border-red-200 dark:border-red-800">
                  <Navigation size={12} className="animate-pulse flex-shrink-0" />
                  <span>
                    <strong>Location Mismatch</strong> — Detected near {bin.detectedLocationName || 'unknown area'},
                    {' '}{bin.locationDistanceM}m from assigned zone
                  </span>
                </div>
              )}

              {/* Action buttons */}
              <div className="flex gap-2">
                <button onClick={() => setSelectedBin(bin)} className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400 font-600 text-sm rounded-xl hover:bg-brand-100 dark:hover:bg-brand-900/40 transition-colors">
                  <Eye size={14} /> Details
                </button>
                {bin.isLocked
                  ? <button onClick={() => handleUnlock(bin)} className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-brand-500 text-white font-600 text-sm rounded-xl hover:bg-brand-600 transition-colors">
                      <Unlock size={14} /> Unlock
                    </button>
                  : <button onClick={() => setLockBin(bin)} className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 font-600 text-sm rounded-xl hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors">
                      <Lock size={14} /> Lock
                    </button>
                }
              </div>
            </div>
          )
        })}
      </div>

      {selectedBin && <DetailModal bin={selectedBin} onClose={() => setSelectedBin(null)} />}
      {lockBin && <LockModal bin={lockBin} onClose={() => setLockBin(null)} onLock={handleLock} saving={saving} />}
    </div>
  )
}
