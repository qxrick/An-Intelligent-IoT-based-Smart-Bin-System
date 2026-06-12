import React, { useState, useEffect } from 'react'
import { Wifi, WifiOff, Activity, AlertTriangle, CheckCircle, Clock, Cpu, RefreshCw, Plus, X, Loader2, RotateCcw, Signal } from 'lucide-react'
import { maintenanceAPI } from '../api/services'

const TYPES      = ['routine','sensor_repair','cleaning','software_update','hardware_fault','other']
const PRIORITIES = ['low','medium','high','critical']
const inputClass = "w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-400 transition"

function uptime(startMs) {
  const s = Math.floor((Date.now()-startMs)/1000)
  const h = Math.floor(s/3600), m = Math.floor((s%3600)/60), sec = s%60
  return `${h}h ${m}m ${sec}s`
}
const START = Date.now() - 3600000 * 14

// MQTT Status colour helper
function mqttColor(isOnline, syncStatus) {
  if (isOnline && syncStatus === 'synced')  return { dot:'bg-green-400',  text:'text-green-600 dark:text-green-400',  label:'Connected' }
  if (isOnline)                             return { dot:'bg-yellow-400', text:'text-yellow-600 dark:text-yellow-400', label:'Waiting' }
  return                                           { dot:'bg-red-500',    text:'text-red-600 dark:text-red-400',       label:'Disconnected' }
}

export default function Maintenance({ bins, addToast, backendOnline }) {
  const [logs,     setLogs]     = useState([])
  const [loading,  setLoading]  = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving,   setSaving]   = useState(false)
  const [, tick]  = useState(0)
  const [form, setForm] = useState({ binId:'', maintenanceType:'routine', description:'', technicianName:'', priority:'medium', scheduledDate:'', cost:0 })

  useEffect(() => { const t = setInterval(() => tick(v=>v+1), 1000); return () => clearInterval(t) }, [])

  useEffect(() => {
    if (!backendOnline) { setLoading(false); return }
    maintenanceAPI.getAll({ limit:20 })
      .then(res => setLogs(res.data.data || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [backendOnline])

  const handleCreate = async () => {
    if (!form.binId || !form.description || !form.technicianName) {
      addToast({ type:'warning', title:'Missing fields', text:'Fill in Bin, description, and technician name' }); return
    }
    setSaving(true)
    try {
      const res = await maintenanceAPI.create(form)
      setLogs(prev => [res.data.data, ...prev])
      addToast({ type:'success', title:'Log created', text:'Maintenance record saved' })
      setShowForm(false)
      setForm({ binId:'', maintenanceType:'routine', description:'', technicianName:'', priority:'medium', scheduledDate:'', cost:0 })
    } catch(err) { addToast({ type:'danger', title:'Error', text: err.response?.data?.message||'Failed to create log' }) }
    finally { setSaving(false) }
  }

  const updateStatus = async (id, repairStatus) => {
    try {
      const res = await maintenanceAPI.update(id, { repairStatus })
      setLogs(prev => prev.map(l => l._id===id ? res.data.data : l))
      addToast({ type:'success', title:'Status updated', text:`Marked as ${repairStatus}` })
    } catch { addToast({ type:'danger', title:'Error', text:'Could not update status' }) }
  }

  const statusBadge = (s) => ({
    pending:     'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400',
    in_progress: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
    completed:   'bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-400',
    cancelled:   'bg-slate-100 dark:bg-slate-700 text-slate-500',
  }[s] || 'bg-slate-100 text-slate-500')

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-700 text-slate-900 dark:text-white">Maintenance</h1>
          <p className="text-sm text-slate-500">Device connectivity, MQTT status, and maintenance logs — UDOM</p>
        </div>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-2 px-4 py-2 bg-brand-500 text-white font-600 text-sm rounded-xl hover:bg-brand-600 transition-colors">
          <Plus size={16} /> Log Maintenance
        </button>
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-700 text-slate-900 dark:text-white">New Maintenance Log</h2>
              <button onClick={() => setShowForm(false)}><X size={20} className="text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-600 text-slate-500 mb-1.5">Bin *</label>
                <select value={form.binId} onChange={e=>setForm(f=>({...f,binId:e.target.value}))} className={inputClass}>
                  <option value="">Select bin…</option>
                  {bins.map(b=><option key={b.id||b.binId} value={b.id||b.binId}>{b.name} ({b.id||b.binId})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-600 text-slate-500 mb-1.5">Type</label>
                <select value={form.maintenanceType} onChange={e=>setForm(f=>({...f,maintenanceType:e.target.value}))} className={inputClass}>
                  {TYPES.map(t=><option key={t} value={t}>{t.replace(/_/g,' ')}</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-600 text-slate-500 mb-1.5">Description *</label>
                <textarea value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} rows={3} className={inputClass} placeholder="Describe the issue…" />
              </div>
              <div>
                <label className="block text-xs font-600 text-slate-500 mb-1.5">Technician *</label>
                <input value={form.technicianName} onChange={e=>setForm(f=>({...f,technicianName:e.target.value}))} className={inputClass} placeholder="Full name" />
              </div>
              <div>
                <label className="block text-xs font-600 text-slate-500 mb-1.5">Priority</label>
                <select value={form.priority} onChange={e=>setForm(f=>({...f,priority:e.target.value}))} className={inputClass}>
                  {PRIORITIES.map(p=><option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-600 text-slate-500 mb-1.5">Scheduled Date</label>
                <input type="date" value={form.scheduledDate} onChange={e=>setForm(f=>({...f,scheduledDate:e.target.value}))} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-600 text-slate-500 mb-1.5">Cost (TZS)</label>
                <input type="number" value={form.cost} onChange={e=>setForm(f=>({...f,cost:e.target.value}))} className={inputClass} />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setShowForm(false)} className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-600 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
              <button onClick={handleCreate} disabled={saving} className="flex-1 py-2.5 rounded-xl bg-brand-500 text-white font-600 text-sm hover:bg-brand-600 disabled:opacity-60 flex items-center justify-center gap-2">
                {saving && <Loader2 size={15} className="animate-spin" />} Save Log
              </button>
            </div>
          </div>
        </div>
      )}

      {/* System uptime stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label:'System Uptime',    value: uptime(START),                                    icon: Clock,    color:'text-brand-500', bg:'bg-brand-50 dark:bg-brand-900/20' },
          { label:'Active Devices',   value: `${bins.filter(b=>b.isOnline||b.sensorStatus==='online').length} / ${bins.length}`, icon: Cpu, color:'text-blue-500', bg:'bg-blue-50 dark:bg-blue-900/20' },
          { label:'MQTT Status',      value: backendOnline ? 'Connected' : 'Disconnected',     icon: Wifi,     color: backendOnline?'text-brand-500':'text-red-500', bg: backendOnline?'bg-brand-50 dark:bg-brand-900/20':'bg-red-50 dark:bg-red-900/20' },
          { label:'Pending Logs',     value: logs.filter(l=>l.repairStatus==='pending').length, icon: AlertTriangle, color:'text-orange-500', bg:'bg-orange-50 dark:bg-orange-900/20' },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-start gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${bg}`}><Icon size={20} className={color} /></div>
            <div><p className="text-xs font-600 text-slate-400">{label}</p><p className="text-sm font-700 text-slate-900 dark:text-white font-mono">{value}</p></div>
          </div>
        ))}
      </div>

      {/* Per-bin Device Connectivity Panel */}
      <div>
        <h2 className="text-sm font-600 text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Device Connectivity Panel</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {bins.map(bin => {
            const isOnline  = bin.isOnline || bin.sensorStatus === 'online'
            const sync      = bin.syncStatus || 'waiting'
            const mqttStyle = mqttColor(isOnline, sync)
            const lastSeen  = bin.lastUpdated
              ? (bin.lastUpdated instanceof Date ? bin.lastUpdated : new Date(bin.lastUpdated)).toLocaleString([], { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' })
              : 'Never'

            return (
              <div key={bin.id||bin.binId} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                {/* Header */}
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-700 text-slate-900 dark:text-white">{bin.name}</h3>
                    <p className="text-xs text-slate-400">{bin.location}</p>
                  </div>
                  <div className={`flex items-center gap-1.5 text-xs font-600 px-2.5 py-1 rounded-full ${isOnline ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
                    {isOnline ? 'Online' : 'Offline'}
                  </div>
                </div>

                {/* Connectivity indicators */}
                <div className="space-y-3">
                  {/* MQTT Broker Status */}
                  <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                    <div className="flex items-center gap-2">
                      <Wifi size={15} className={mqttStyle.text} />
                      <span className="text-xs text-slate-500 dark:text-slate-400">MQTT Broker</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${mqttStyle.dot}`} />
                      <span className={`text-xs font-700 ${mqttStyle.text}`}>{mqttStyle.label}</span>
                    </div>
                  </div>

                  {/* ESP32 Status */}
                  <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                    <div className="flex items-center gap-2">
                      <Cpu size={15} className={isOnline ? 'text-brand-500' : 'text-slate-400'} />
                      <span className="text-xs text-slate-500 dark:text-slate-400">ESP32 Status</span>
                    </div>
                    <span className={`text-xs font-700 ${isOnline ? 'text-brand-500' : 'text-slate-400'}`}>
                      {isOnline ? 'Running' : 'Disconnected'}
                    </span>
                  </div>

                  {/* Sync Status */}
                  <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                    <div className="flex items-center gap-2">
                      <RotateCcw size={15} className={sync === 'synced' ? 'text-brand-500' : 'text-yellow-500'} />
                      <span className="text-xs text-slate-500 dark:text-slate-400">Synchronization</span>
                    </div>
                    <span className={`text-xs font-700 capitalize ${sync === 'synced' ? 'text-brand-500' : sync === 'failed' ? 'text-red-500' : 'text-yellow-600'}`}>
                      {sync}
                    </span>
                  </div>

                  {/* Last Data Received */}
                  <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                    <div className="flex items-center gap-2">
                      <Clock size={15} className="text-slate-400" />
                      <span className="text-xs text-slate-500 dark:text-slate-400">Last Data Received</span>
                    </div>
                    <span className="text-xs font-600 text-slate-900 dark:text-white">{lastSeen}</span>
                  </div>

                  {/* Signal / Health */}
                  <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                    <div className="flex items-center gap-2">
                      <Signal size={15} className={isOnline ? 'text-brand-500' : 'text-slate-400'} />
                      <span className="text-xs text-slate-500 dark:text-slate-400">Connection Health</span>
                    </div>
                    <div className="flex gap-1">
                      {[1,2,3,4].map(i => (
                        <div key={i} className={`w-1.5 rounded-full ${isOnline && i <= 3 ? 'bg-brand-500' : !isOnline ? 'bg-slate-200 dark:bg-slate-600' : 'bg-slate-200 dark:bg-slate-600'}`} style={{ height: `${6 + i*3}px` }} />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Fill bar */}
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                    <span>Fill Level</span><span className="font-700 text-slate-900 dark:text-white">{Math.round(bin.fill||0)}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-700 ${(bin.fill||0)>=90?'bg-red-500':(bin.fill||0)>=70?'bg-yellow-400':'bg-brand-500'}`} style={{ width:`${bin.fill||0}%` }} />
                  </div>
                </div>

                {/* MAC address */}
                {bin.mac && (
                  <p className="text-[10px] text-slate-400 font-mono mt-2 text-center">
                    MAC: {bin.mac}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Maintenance logs */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-700 text-slate-900 dark:text-white">Maintenance Records</h2>
          {loading && <Loader2 size={16} className="animate-spin text-brand-400" />}
        </div>
        {logs.length === 0 && !loading ? (
          <div className="text-center py-12 text-slate-400 text-sm">
            <RefreshCw size={28} className="mx-auto mb-3 opacity-30" />
            <p>No maintenance records yet</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50 dark:divide-slate-800">
            {logs.map(log => (
              <div key={log._id} className="px-5 py-4 flex items-start gap-4">
                <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${log.priority==='critical'?'bg-red-500':log.priority==='high'?'bg-orange-400':log.priority==='medium'?'bg-yellow-400':'bg-brand-400'}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-700 text-slate-900 dark:text-white">{log.bin?.name||log.binId}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded font-600 uppercase bg-slate-100 dark:bg-slate-700 text-slate-500">{log.maintenanceType?.replace(/_/g,' ')}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-600 ${statusBadge(log.repairStatus)}`}>{log.repairStatus}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{log.description}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Technician: {log.technicianName}</p>
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span className="text-[10px] text-slate-400 font-mono">{new Date(log.createdAt).toLocaleDateString()}</span>
                  {log.repairStatus !== 'completed' && (
                    <button onClick={() => updateStatus(log._id, 'completed')} className="text-[10px] px-2 py-0.5 rounded bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400 hover:bg-brand-100 font-600">
                      Mark done
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
