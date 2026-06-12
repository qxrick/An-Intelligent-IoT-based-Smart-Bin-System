// ─────────────────────────────────────────────────────────────
//  BinCommandPanel — sends MQTT commands to physical ESP32 bins
//  Appears as a slide-over panel when admin clicks "Control Bin"
// ─────────────────────────────────────────────────────────────
import React, { useState } from 'react'
import { X, Unlock, Lock, RotateCcw, MapPin, Settings, Loader2, CheckCircle, AlertTriangle, Zap, ChevronDown, ChevronUp } from 'lucide-react'
import { mqttAPI } from '../api/services'

// Lid icon SVG (lucide doesn't have one)
const LidOpen  = () => <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 8h14M3 12h18M7 16h10"/></svg>
const LidClose = () => <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18"/></svg>

const CMD_BTNS = [
  { id:'open-lid',  label:'Open Lid',   icon:LidOpen,  color:'bg-blue-500 hover:bg-blue-600',   fn: (id) => mqttAPI.openLid(id)  },
  { id:'close-lid', label:'Close Lid',  icon:LidClose, color:'bg-slate-500 hover:bg-slate-600', fn: (id) => mqttAPI.closeLid(id) },
  { id:'lock',      label:'Lock Bin',   icon:Lock,     color:'bg-orange-500 hover:bg-orange-600',fn:(id)  => mqttAPI.lockBin(id)  },
  { id:'unlock',    label:'Unlock',     icon:Unlock,   color:'bg-brand-500 hover:bg-brand-600', fn: (id) => mqttAPI.unlockBin(id)},
  { id:'reboot',    label:'Reboot ESP32',icon:RotateCcw,color:'bg-red-500 hover:bg-red-600',   fn: (id) => mqttAPI.rebootBin(id)},
]

export default function BinCommandPanel({ bin, onClose, addToast }) {
  const [loading,  setLoading]  = useState(null)  // which command is loading
  const [result,   setResult]   = useState(null)
  const [showLoc,  setShowLoc]  = useState(false)
  const [locForm,  setLocForm]  = useState({ action:'add', name:'', lat:'', lon:'' })
  const [locLoading, setLocLoading] = useState(false)

  const sendCmd = async (btn) => {
    setLoading(btn.id); setResult(null)
    try {
      const res = await btn.fn(bin.id || bin.binId)
      setResult({ ok:true, msg: res.data.message || `${btn.label} sent` })
      addToast({ type:'success', title:`Command sent`, text:`${btn.label} → ${bin.name}` })
    } catch (err) {
      const msg = err.response?.data?.message || `Failed: ${btn.label}`
      setResult({ ok:false, msg })
      addToast({ type:'danger', title:'Command failed', text: msg })
    } finally { setLoading(null) }
  }

  const sendLocation = async () => {
    if (!locForm.name) { addToast({ type:'warning', title:'Name required', text:'Enter a location name' }); return }
    setLocLoading(true)
    try {
      await mqttAPI.addLocation(bin.id||bin.binId, locForm.name, parseFloat(locForm.lat)||0, parseFloat(locForm.lon)||0)
      addToast({ type:'success', title:'Location sent', text:`"${locForm.name}" added to ${bin.name}` })
      setLocForm({ action:'add', name:'', lat:'', lon:'' })
    } catch(err) {
      addToast({ type:'danger', title:'Location failed', text: err.response?.data?.message || 'Error' })
    } finally { setLocLoading(false) }
  }

  const removeLocation = async () => {
    if (!locForm.name) { addToast({ type:'warning', title:'Name required', text:'Enter the location name to remove' }); return }
    setLocLoading(true)
    try {
      await mqttAPI.removeLocation(bin.id||bin.binId, locForm.name)
      addToast({ type:'success', title:'Location removed', text:`"${locForm.name}" removed from ${bin.name}` })
      setLocForm(f => ({ ...f, name:'' }))
    } catch(err) {
      addToast({ type:'danger', title:'Error', text: err.response?.data?.message||'Error' })
    } finally { setLocLoading(false) }
  }

  const isOnline = bin.isOnline || bin.sensorStatus === 'online'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end p-4 bg-black/40" onClick={onClose}>
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-sm h-auto max-h-[90vh] overflow-y-auto notification-slide" onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="font-700 text-slate-900 dark:text-white">{bin.name} — Control</h2>
            <div className="flex items-center gap-2 mt-0.5">
              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-400 animate-pulse' : 'bg-slate-300'}`} />
              <span className={`text-xs font-500 ${isOnline ? 'text-green-600 dark:text-green-400' : 'text-slate-400'}`}>
                {isOnline ? 'Online — MQTT connected' : 'Offline — commands may not deliver'}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"><X size={18} /></button>
        </div>

        {/* Bin info strip */}
        <div className="mx-5 mt-4 p-3 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs text-slate-500 dark:text-slate-400 space-y-1">
          <div className="flex justify-between"><span>Bin ID</span><span className="font-mono font-600 text-slate-900 dark:text-white">{bin.id || bin.binId}</span></div>
          {bin.mac && <div className="flex justify-between"><span>MAC</span><span className="font-mono font-600 text-slate-900 dark:text-white">{bin.mac}</span></div>}
          <div className="flex justify-between"><span>Fill Level</span><span className={`font-700 ${bin.fill>=90?'text-red-500':bin.fill>=70?'text-yellow-500':'text-brand-500'}`}>{Math.round(bin.fill||0)}%</span></div>
          <div className="flex justify-between"><span>MQTT Status</span><span className="font-600 text-slate-900 dark:text-white">{bin.mqttStatus || (isOnline?'AVAILABLE':'OFFLINE')}</span></div>
        </div>

        {/* Result feedback */}
        {result && (
          <div className={`mx-5 mt-3 flex items-center gap-2 px-3 py-2 rounded-xl text-sm ${result.ok ? 'bg-brand-50 dark:bg-brand-900/20 text-brand-700 dark:text-brand-400' : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400'}`}>
            {result.ok ? <CheckCircle size={14} /> : <AlertTriangle size={14} />}
            {result.msg}
          </div>
        )}

        {/* Commands */}
        <div className="px-5 py-4">
          <p className="text-xs font-600 text-slate-400 uppercase tracking-wide mb-3">Hardware Commands</p>
          <div className="grid grid-cols-2 gap-2">
            {CMD_BTNS.map(btn => (
              <button
                key={btn.id}
                onClick={() => sendCmd(btn)}
                disabled={loading === btn.id}
                className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl text-white font-600 text-sm transition-all ${btn.color} disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {loading === btn.id
                  ? <Loader2 size={15} className="animate-spin" />
                  : <btn.icon />
                }
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Location management */}
        <div className="px-5 pb-4">
          <button
            onClick={() => setShowLoc(v => !v)}
            className="w-full flex items-center justify-between py-2.5 text-sm font-600 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <div className="flex items-center gap-2"><MapPin size={15} /> Named Locations</div>
            {showLoc ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          {showLoc && (
            <div className="space-y-3 mt-2">
              <p className="text-xs text-slate-400">Add named places to the bin's local memory (NVS). Used for redirect messages on the bin's LCD.</p>
              <div className="space-y-2">
                <input value={locForm.name} onChange={e => setLocForm(f=>({...f,name:e.target.value}))} placeholder="Location name (e.g. Library)" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-400 text-slate-900 dark:text-white" />
                <div className="grid grid-cols-2 gap-2">
                  <input value={locForm.lat} onChange={e => setLocForm(f=>({...f,lat:e.target.value}))} placeholder="Latitude" type="number" step="any" className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-400 text-slate-900 dark:text-white" />
                  <input value={locForm.lon} onChange={e => setLocForm(f=>({...f,lon:e.target.value}))} placeholder="Longitude" type="number" step="any" className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-400 text-slate-900 dark:text-white" />
                </div>
                <div className="flex gap-2">
                  <button onClick={sendLocation} disabled={locLoading} className="flex-1 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-600 disabled:opacity-50 flex items-center justify-center gap-1">
                    {locLoading ? <Loader2 size={13} className="animate-spin" /> : <MapPin size={13} />} Add
                  </button>
                  <button onClick={removeLocation} disabled={locLoading} className="flex-1 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-600 disabled:opacity-50 flex items-center justify-center gap-1">
                    <X size={13} /> Remove
                  </button>
                </div>
              </div>

              {/* Stored locations */}
              {(bin.namedLocations || []).length > 0 && (
                <div className="mt-2 space-y-1">
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide font-600">Stored on this bin</p>
                  {(bin.namedLocations||[]).map(loc => (
                    <div key={loc.name} className="flex items-center gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-800 rounded-lg text-xs">
                      <MapPin size={11} className="text-brand-400 flex-shrink-0" />
                      <span className="font-600 text-slate-900 dark:text-white flex-1">{loc.name}</span>
                      <span className="text-slate-400 font-mono">{loc.latitude?.toFixed(4)}, {loc.longitude?.toFixed(4)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Config section */}
        <div className="px-5 pb-5 border-t border-slate-100 dark:border-slate-800 pt-4">
          <p className="text-xs font-600 text-slate-400 uppercase tracking-wide mb-3 flex items-center gap-1"><Settings size={12} /> Device Config</p>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-300">Full threshold (%)</span>
              <input
                type="number" min="50" max="100" defaultValue="90"
                onBlur={async (e) => {
                  try {
                    await mqttAPI.updateConfig(bin.id||bin.binId, { full_threshold: parseInt(e.target.value) })
                    addToast({ type:'success', title:'Config updated', text:`Full threshold set to ${e.target.value}%` })
                  } catch { addToast({ type:'danger', title:'Config failed', text:'Could not update config' }) }
                }}
                className="w-20 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-sm text-center outline-none focus:ring-2 focus:ring-brand-400 text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}
