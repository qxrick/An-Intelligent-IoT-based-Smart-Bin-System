import React, { useState } from 'react'
import { Plus, Search, Phone, Mail, Trash2, Edit3, MapPin, Clock, X, Loader2, Users, Send, History, Zap } from 'lucide-react'
import { collectorAPI, smsAPI } from '../api/services'

const AREAS  = ['New Block 1','New Block 2','New Block 3','Backup Collector','Main Library','Administration Block','Science Block']
const COLORS = ['from-brand-400 to-brand-600','from-blue-400 to-blue-600','from-purple-400 to-purple-600','from-rose-400 to-rose-600','from-amber-400 to-amber-600']
const inputClass = 'w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-400 transition'
const initials = (name) => (name||'?').charAt(0).toUpperCase()

const QUICK_ACTIONS = [
  { key:'bin_full',       label:'Bin Full' },
  { key:'collect_waste',  label:'Collect Waste' },
  { key:'maintenance',    label:'Maintenance Required' },
  { key:'bin_locked',     label:'Bin Locked' },
  { key:'device_offline', label:'Device Offline' },
  { key:'sync_failure',   label:'Sync Failure' },
  { key:'inspection',     label:'Inspection Required' },
]

export default function Collectors({ collectors, setCollectors, bins, addToast, backendOnline }) {
  const [search,   setSearch]   = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editId,   setEditId]   = useState(null)
  const [saving,   setSaving]   = useState(false)
  const [form, setForm] = useState({ name:'', phone:'', email:'', area:AREAS[0], shiftStart:'06:00', shiftEnd:'14:00', status:'active', assignedBins:[] })

  // SMS modal
  const [smsModal,    setSmsModal]    = useState(null) // { collector, mode: 'manual'|'quick'|'history' }
  const [smsMessage,  setSmsMessage]  = useState('')
  const [smsSending,  setSmsSending]  = useState(false)
  const [smsHistory,  setSmsHistory]  = useState([])
  const [histLoading, setHistLoading] = useState(false)

  const filtered = collectors.filter(c =>
    (c.name||'').toLowerCase().includes(search.toLowerCase()) ||
    (c.email||'').toLowerCase().includes(search.toLowerCase()) ||
    (c.area||c.assignedArea||'').toLowerCase().includes(search.toLowerCase())
  )

  const resetForm = () => {
    setForm({ name:'', phone:'', email:'', area:AREAS[0], shiftStart:'06:00', shiftEnd:'14:00', status:'active', assignedBins:[] })
    setEditId(null); setShowForm(false)
  }

  const normalise = (c) => ({
    _id:c._id, id:c._id, name:c.name, phone:c.phone, email:c.email,
    area:c.assignedArea||c.area, shift:`${c.shiftStart} – ${c.shiftEnd}`,
    status:c.status==='active'?'Active':c.status==='offline'?'Offline':c.status,
    isOnline:c.isOnline, assignedBins:(c.assignedBins||[]).map(b=>b.binId||b._id||b),
    tripsCompleted:c.tripsCompleted||0, rating:c.rating||5,
  })

  const handleSubmit = async () => {
    if (!form.name||!form.phone||!form.email) { addToast({ type:'warning', title:'Missing fields', text:'Name, phone and email are required' }); return }
    setSaving(true)
    try {
      const payload = {
        name:form.name, phone:form.phone, email:form.email,
        assignedArea:form.area, shiftStart:form.shiftStart, shiftEnd:form.shiftEnd,
        status:form.status,
        assignedBins:bins.filter(b=>(form.assignedBins||[]).includes(b.id||b.binId)).map(b=>b._id),
      }
      if (backendOnline) {
        if (editId) {
          const res = await collectorAPI.update(editId, payload)
          setCollectors(prev=>prev.map(x=>x._id===editId?normalise(res.data.data):x))
        } else {
          const res = await collectorAPI.create(payload)
          setCollectors(prev=>[...prev, normalise(res.data.data)])
        }
      } else {
        if (editId) {
          setCollectors(prev=>prev.map(x=>x._id===editId?{...x,name:form.name,phone:form.phone,email:form.email,area:form.area,shift:`${form.shiftStart} – ${form.shiftEnd}`,status:form.status==='active'?'Active':'Offline'}:x))
        } else {
          setCollectors(prev=>[...prev,{_id:Date.now().toString(),id:Date.now().toString(),name:form.name,phone:form.phone,email:form.email,area:form.area,shift:`${form.shiftStart} – ${form.shiftEnd}`,status:'Active',isOnline:false,assignedBins:[],tripsCompleted:0,rating:5}])
        }
      }
      addToast({ type:'success', title:editId?'Collector updated':'Collector added', text:`${form.name} saved successfully` })
      resetForm()
    } catch (err) {
      addToast({ type:'danger', title:'Error', text:err.response?.data?.message||'Failed to save collector' })
    } finally { setSaving(false) }
  }

  const handleEdit = (c) => {
    const [s,e] = (c.shift||'06:00 – 14:00').split(' – ')
    setForm({ name:c.name, phone:c.phone, email:c.email||'', area:c.area||AREAS[0], shiftStart:s||'06:00', shiftEnd:e||'14:00', status:(c.status==='Active'||c.status==='active')?'active':'offline', assignedBins:c.assignedBins||[] })
    setEditId(c._id); setShowForm(true)
  }

  const handleRemove = async (c) => {
    if (!window.confirm(`Remove ${c.name} from the system?`)) return
    try {
      if (backendOnline) await collectorAPI.delete(c._id)
      setCollectors(prev=>prev.filter(x=>x._id!==c._id))
      addToast({ type:'info', title:'Removed', text:`${c.name} removed from system` })
    } catch { addToast({ type:'danger', title:'Error', text:'Could not remove collector' }) }
  }

  // ── SMS ───────────────────────────────────────────────────
  const openSmsModal = (collector, mode) => {
    setSmsModal({ collector, mode })
    setSmsMessage('')
    if (mode === 'history') loadHistory(collector.name)
  }

  const loadHistory = async (collectorName) => {
    setHistLoading(true)
    try {
      const res = await smsAPI.getHistory({ limit: 30 })
      setSmsHistory((res.data.data||[]).filter(l=>l.collectorName===collectorName))
    } catch {} finally { setHistLoading(false) }
  }

  const handleSendManual = async () => {
    if (!smsMessage.trim()) { addToast({ type:'warning', title:'Empty message', text:'Type a message first' }); return }
    setSmsSending(true)
    try {
      const res = await smsAPI.send({ collectorId:smsModal.collector._id, message:smsMessage, messageType:'custom' })
      if (res.data.success) { addToast({ type:'success', title:'SMS sent!', text:`Message sent to ${smsModal.collector.name}` }); setSmsModal(null) }
      else addToast({ type:'danger', title:'Failed', text:res.data.message })
    } catch (err) { addToast({ type:'danger', title:'Error', text:err.response?.data?.message||'SMS failed' }) }
    finally { setSmsSending(false) }
  }

  const handleQuickAction = async (actionType) => {
    setSmsSending(true)
    try {
      const res = await smsAPI.sendQuick({ collectorId:smsModal.collector._id, actionType })
      if (res.data.success) { addToast({ type:'success', title:'Quick SMS sent!', text:res.data.message }); setSmsModal(null) }
      else addToast({ type:'danger', title:'Failed', text:res.data.message })
    } catch (err) { addToast({ type:'danger', title:'Error', text:err.response?.data?.message||'SMS failed' }) }
    finally { setSmsSending(false) }
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-700 text-slate-900 dark:text-white">Garbage Collectors</h1>
          <p className="text-sm text-slate-500">University of Dodoma (UDOM) · {collectors.filter(c=>c.status==='Active'||c.status==='active').length} active · {collectors.length} total</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
            <Search size={15} className="text-slate-400" />
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search collectors…" className="bg-transparent text-sm outline-none w-36 text-slate-900 dark:text-white" />
          </div>
          <button onClick={() => { resetForm(); setShowForm(true) }} className="flex items-center gap-2 px-4 py-2 bg-brand-500 text-white font-600 text-sm rounded-xl hover:bg-brand-600 transition-colors">
            <Plus size={16} /> Add Collector
          </button>
        </div>
      </div>

      {/* Add/Edit Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-700 text-slate-900 dark:text-white">{editId?'Edit Collector':'Add Collector'}</h2>
              <button onClick={resetForm}><X size={20} className="text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2"><label className="block text-xs font-600 text-slate-500 mb-1.5">Full Name *</label><input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="e.g. Jackson" className={inputClass} /></div>
              <div><label className="block text-xs font-600 text-slate-500 mb-1.5">Phone *</label><input value={form.phone} onChange={e=>setForm(f=>({...f,phone:e.target.value}))} placeholder="+255 7XX XXX XXX" className={inputClass} /></div>
              <div><label className="block text-xs font-600 text-slate-500 mb-1.5">Email *</label><input type="email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} className={inputClass} /></div>
              <div><label className="block text-xs font-600 text-slate-500 mb-1.5">Assigned Area</label><select value={form.area} onChange={e=>setForm(f=>({...f,area:e.target.value}))} className={inputClass}>{AREAS.map(a=><option key={a}>{a}</option>)}</select></div>
              <div><label className="block text-xs font-600 text-slate-500 mb-1.5">Status</label><select value={form.status} onChange={e=>setForm(f=>({...f,status:e.target.value}))} className={inputClass}><option value="active">Active</option><option value="offline">Offline</option></select></div>
              <div><label className="block text-xs font-600 text-slate-500 mb-1.5">Shift Start</label><input type="time" value={form.shiftStart} onChange={e=>setForm(f=>({...f,shiftStart:e.target.value}))} className={inputClass} /></div>
              <div><label className="block text-xs font-600 text-slate-500 mb-1.5">Shift End</label><input type="time" value={form.shiftEnd} onChange={e=>setForm(f=>({...f,shiftEnd:e.target.value}))} className={inputClass} /></div>
              <div className="col-span-2">
                <label className="block text-xs font-600 text-slate-500 mb-1.5">Assign Bins</label>
                <div className="flex gap-4">
                  {bins.map(b=>(
                    <label key={b.id||b.binId} className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={(form.assignedBins||[]).includes(b.id||b.binId)} onChange={e=>setForm(f=>({...f,assignedBins:e.target.checked?[...(f.assignedBins||[]),b.id||b.binId]:(f.assignedBins||[]).filter(id=>id!==b.id&&id!==b.binId)}))} className="accent-brand-500" />
                      <span className="text-xs text-slate-600 dark:text-slate-300">{b.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={resetForm} className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-600 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
              <button onClick={handleSubmit} disabled={saving} className="flex-1 py-2.5 rounded-xl bg-brand-500 text-white font-600 text-sm hover:bg-brand-600 disabled:opacity-60 flex items-center justify-center gap-2">
                {saving && <Loader2 size={15} className="animate-spin" />} {editId?'Save Changes':'Add Collector'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SMS Modal */}
      {smsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-700 text-slate-900 dark:text-white flex items-center gap-2">
                  {smsModal.mode==='manual' ? <Send size={16}/> : smsModal.mode==='quick' ? <Zap size={16}/> : <History size={16}/>}
                  {smsModal.mode==='manual'?'Send SMS':smsModal.mode==='quick'?'Quick SMS':'SMS History'}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">{smsModal.collector.name} · {smsModal.collector.phone}</p>
              </div>
              <button onClick={()=>setSmsModal(null)}><X size={20} className="text-slate-400" /></button>
            </div>

            {smsModal.mode==='manual' && (
              <div className="space-y-4">
                <textarea rows={5} className={inputClass+' resize-none'} value={smsMessage}
                  onChange={e=>setSmsMessage(e.target.value)}
                  placeholder={`Type your message to ${smsModal.collector.name}…`} />
                <p className="text-xs text-slate-400">{smsMessage.length} characters</p>
                <div className="flex gap-3">
                  <button onClick={()=>setSmsModal(null)} className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 font-600 text-sm">Cancel</button>
                  <button onClick={handleSendManual} disabled={smsSending||!backendOnline}
                    className="flex-1 py-2.5 rounded-xl bg-brand-500 text-white font-600 text-sm hover:bg-brand-600 disabled:opacity-60 flex items-center justify-center gap-2">
                    {smsSending?<Loader2 size={14} className="animate-spin"/>:<Send size={14}/>} Send SMS
                  </button>
                </div>
              </div>
            )}

            {smsModal.mode==='quick' && (
              <div>
                <p className="text-xs text-slate-500 mb-3">Tap a button to send a pre-written SMS to <strong>{smsModal.collector.name}</strong></p>
                <div className="grid grid-cols-2 gap-2">
                  {QUICK_ACTIONS.map(({key,label})=>(
                    <button key={key} onClick={()=>handleQuickAction(key)} disabled={smsSending||!backendOnline}
                      className="py-3 px-4 rounded-xl border-2 border-slate-200 dark:border-slate-700 text-sm font-600 text-slate-700 dark:text-slate-300 hover:border-brand-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20 transition disabled:opacity-50 text-left">
                      {smsSending ? <Loader2 size={13} className="animate-spin mx-auto"/> : label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {smsModal.mode==='history' && (
              <div>
                {histLoading ? (
                  <div className="text-center py-8"><Loader2 size={20} className="animate-spin text-slate-400 mx-auto"/></div>
                ) : smsHistory.length===0 ? (
                  <p className="text-center py-8 text-slate-400 text-sm">No SMS history for {smsModal.collector.name}</p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {smsHistory.map(log=>(
                      <div key={log._id} className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className={`text-xs font-600 px-2 py-0.5 rounded-lg ${log.status==='sent'?'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400':log.status==='failed'?'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400':'bg-yellow-100 text-yellow-700'}`}>{log.status}</span>
                          <span className="text-xs text-slate-400">{new Date(log.sentAt||log.createdAt).toLocaleString('en-TZ',{timeZone:'Africa/Dar_es_Salaam',dateStyle:'short',timeStyle:'short'})}</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">{log.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Collectors Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800">
                {['Collector','Contact','Area & Shift','Assigned Bin','Status','Actions'].map(h=>(
                  <th key={h} className="text-left text-xs font-600 text-slate-400 uppercase tracking-wide px-5 py-3.5">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {filtered.map((c,i)=>(
                <tr key={c._id||c.id||i} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${COLORS[i%COLORS.length]} flex items-center justify-center text-white text-sm font-700 flex-shrink-0`}>
                        {initials(c.name)}
                      </div>
                      <div>
                        <p className="font-600 text-slate-900 dark:text-white text-sm">{c.name}</p>
                        <p className="text-xs text-slate-400">{c.tripsCompleted||0} trips · ★{Number(c.rating||5).toFixed(1)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500"><Phone size={11}/>{c.phone}</div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500"><Mail size={11}/>{c.email}</div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500"><MapPin size={11}/>{c.area||c.assignedArea}</div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500"><Clock size={11}/>{c.shift}</div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex gap-1 flex-wrap">
                      {(c.assignedBins||[]).length>0
                        ?(c.assignedBins||[]).map(bid=>(
                            <span key={bid} className="text-xs bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400 px-2 py-0.5 rounded-lg font-600">
                              {bins.find(b=>b.id===bid||b.binId===bid)?.name||bid}
                            </span>
                          ))
                        :<span className="text-xs text-slate-400">Backup</span>
                      }
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-600 px-2.5 py-1 rounded-full ${(c.status==='Active'||c.status==='active')?'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400':'bg-slate-100 dark:bg-slate-700 text-slate-500'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${(c.status==='Active'||c.status==='active')?'bg-green-500 animate-pulse':'bg-slate-400'}`}/>
                      {c.status==='active'?'Active':c.status}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1">
                      <button onClick={()=>openSmsModal(c,'manual')} title="Send SMS" className="p-2 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20 transition-colors"><Send size={14}/></button>
                      <button onClick={()=>openSmsModal(c,'quick')}  title="Quick SMS" className="p-2 rounded-lg text-slate-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition-colors"><Zap size={14}/></button>
                      <button onClick={()=>openSmsModal(c,'history')} title="SMS History" className="p-2 rounded-lg text-slate-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors"><History size={14}/></button>
                      <button onClick={()=>handleEdit(c)} title="Edit" className="p-2 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"><Edit3 size={14}/></button>
                      <button onClick={()=>handleRemove(c)} title="Remove" className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"><Trash2 size={14}/></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length===0 && (
            <div className="text-center py-16 text-slate-400 text-sm">
              <Users size={32} className="mx-auto mb-3 opacity-40"/>
              <p>No collectors found</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
