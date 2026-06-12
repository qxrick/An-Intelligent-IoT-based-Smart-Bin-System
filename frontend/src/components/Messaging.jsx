import React, { useState, useRef, useEffect } from 'react'
import { Send, AlertTriangle, Trash2, Wrench, Lock, CheckCircle, Loader2, CheckCheck, Search } from 'lucide-react'
import { messageAPI } from '../api/services'

const QUICK_ACTIONS = [
  { label:'Collect Waste',      icon:Trash2,        text:'📢 Please proceed to collect waste from your assigned bin.',        type:'collect_waste',   color:'bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400' },
  { label:'Bin Full',           icon:AlertTriangle, text:'🚨 ALERT: Your assigned bin is full. Please collect immediately.', type:'bin_full',        color:'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400' },
  { label:'Maintenance Required',icon:Wrench,       text:'🔧 Maintenance required at your assigned bin. Please inspect.',    type:'maintenance',     color:'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400' },
  { label:'Bin Locked',         icon:Lock,          text:'🔒 Your assigned bin has been locked. Standby for instructions.',  type:'bin_full',        color:'bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400' },
  { label:'Inspection Required',icon:CheckCircle,   text:'🔍 Please inspect your assigned bin and report the condition.',    type:'direct',          color:'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400' },
]

const initials = (name) => (name||'?').charAt(0).toUpperCase()

function Bubble({ msg, currentUserId }) {
  const isMine = msg.sender?._id === currentUserId || msg.sender === currentUserId || msg.from === 'Admin'
  const timeStr = msg.createdAt || msg.time
  return (
    <div className={`flex gap-3 ${isMine ? 'flex-row-reverse' : ''}`}>
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-700 flex-shrink-0 ${isMine ? 'bg-brand-500 text-white' : 'bg-gradient-to-br from-slate-400 to-slate-600 text-white'}`}>
        {isMine ? initials(msg.sender?.name||'Admin') : initials(msg.recipient?.name||msg.to||'?')}
      </div>
      <div className={`max-w-[70%] flex flex-col gap-1 ${isMine ? 'items-end' : 'items-start'}`}>
        <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${isMine ? 'bg-brand-500 text-white rounded-tr-sm' : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-tl-sm'}`}>
          <p>{msg.body || msg.text}</p>
        </div>
        <div className={`flex items-center gap-1.5 text-[10px] text-slate-400 ${isMine ? 'flex-row-reverse' : ''}`}>
          <span>{timeStr ? new Date(timeStr).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) : ''}</span>
          {isMine && <CheckCheck size={11} className={msg.isRead ? 'text-brand-400' : 'text-slate-300'} />}
        </div>
      </div>
    </div>
  )
}

export default function Messaging({ collectors, bins, messages, setMessages, addToast, user, backendOnline }) {
  const [selected, setSelected] = useState(collectors[0]?._id || collectors[0]?.id || null)
  const [text,     setText]     = useState('')
  const [sending,  setSending]  = useState(false)
  const [loading,  setLoading]  = useState(false)
  const [search,   setSearch]   = useState('')
  const bottomRef = useRef(null)

  const collector = collectors.find(c => (c._id||c.id) === selected)

  const thread = messages.filter(m => {
    const msgTo   = m.recipient?._id || m.recipient || m.to
    const msgFrom = m.sender?._id    || m.sender    || m.from
    return msgTo === collector?.name || msgFrom === collector?.name ||
           msgTo === collector?._id  || msgFrom === collector?._id
  })

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:'smooth' }) }, [thread.length])

  useEffect(() => {
    if (!collector || !backendOnline) return
    setLoading(true)
    messageAPI.getAll().then(res => setMessages(res.data.data || [])).catch(() => {}).finally(() => setLoading(false))
  }, [selected, backendOnline])

  const send = async (body) => {
    if (!collector || !body.trim()) return
    setSending(true)
    try {
      if (backendOnline && collector.userId) {
        const res = await messageAPI.send({ recipient: collector.userId, body, type:'direct' })
        setMessages(prev => [...prev, res.data.data])
      } else {
        setMessages(prev => [...prev, { _id: Date.now().toString(), body, from:'Admin', to: collector.name, time: new Date(), createdAt: new Date(), isRead: false }])
      }
      addToast({ type:'success', title:'Message sent', text:`Delivered to ${collector.name}` })
      setText('')
    } catch { addToast({ type:'danger', title:'Error', text:'Failed to send message' }) }
    finally { setSending(false) }
  }

  const filteredCollectors = collectors.filter(c =>
    (c.name||'').toLowerCase().includes(search.toLowerCase()) ||
    (c.area||c.assignedArea||'').toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-700 text-slate-900 dark:text-white">Messaging</h1>
        <p className="text-sm text-slate-500">Send instructions and alerts to garbage collectors · {backendOnline ? 'Real-time' : 'Offline mode'}</p>
      </div>

      <div className="flex gap-4 h-[calc(100vh-220px)] min-h-[500px]">
        {/* Collector list */}
        <div className="w-64 flex-shrink-0 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
            <p className="text-xs font-600 text-slate-400 uppercase tracking-wide mb-2">Collectors</p>
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 rounded-xl px-2 py-1.5">
              <Search size={13} className="text-slate-400" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search…" className="bg-transparent text-xs text-slate-900 dark:text-white outline-none flex-1" />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {filteredCollectors.map((c, i) => {
              const id     = c._id || c.id
              const unread = messages.filter(m => (m.to===c.name || m.recipient===id) && !m.isRead && !m.read).length
              const assignedBin = bins.find(b => (c.assignedBins||[]).includes(b.id||b.binId))
              return (
                <button key={id} onClick={() => setSelected(id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${selected===id ? 'bg-brand-50 dark:bg-brand-900/20 border-r-2 border-brand-500' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}>
                  <div className="relative flex-shrink-0">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-700 ${['bg-brand-500','bg-blue-500','bg-purple-500','bg-amber-500'][i%4]}`}>
                      {initials(c.name)}
                    </div>
                    <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-slate-900 ${c.isOnline||c.status==='Active' ? 'bg-green-400' : 'bg-slate-300'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-600 text-slate-900 dark:text-white truncate">{c.name}</p>
                    <p className="text-xs text-slate-400 truncate">{assignedBin ? assignedBin.name : c.area||c.assignedArea}</p>
                  </div>
                  {unread > 0 && <span className="w-5 h-5 bg-red-500 text-white text-[10px] font-700 rounded-full flex items-center justify-center flex-shrink-0">{unread}</span>}
                </button>
              )
            })}
          </div>
        </div>

        {/* Chat area */}
        <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {collector ? (
            <>
              {/* Chat header */}
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white text-xs font-700">{initials(collector.name)}</div>
                <div>
                  <p className="font-600 text-slate-900 dark:text-white text-sm">{collector.name}</p>
                  <p className="text-xs text-slate-400">{collector.area||collector.assignedArea} · {collector.status==='active'?'Active':collector.status}</p>
                </div>
                <div className="ml-auto flex gap-1 flex-wrap">
                  {(collector.assignedBins||[]).map(bid => {
                    const bin = bins.find(b => b.id===bid || b.binId===bid || b._id===bid)
                    return bin ? (
                      <span key={bid} className={`text-[10px] px-2 py-0.5 rounded-full font-600 ${bin.fill>=90?'bg-red-100 text-red-600':bin.fill>=70?'bg-yellow-100 text-yellow-700':'bg-brand-100 text-brand-700'}`}>
                        {bin.name} · {Math.round(bin.fill)}%
                      </span>
                    ) : null
                  })}
                </div>
              </div>

              {/* Quick actions */}
              <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex gap-2 overflow-x-auto">
                {QUICK_ACTIONS.map(qa => (
                  <button key={qa.label} onClick={() => send(qa.text)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-600 flex-shrink-0 transition-colors ${qa.color} hover:opacity-80`}>
                    <qa.icon size={12} />{qa.label}
                  </button>
                ))}
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-slate-50 dark:bg-slate-950/50">
                {loading && <div className="flex justify-center py-8"><Loader2 size={20} className="animate-spin text-brand-400" /></div>}
                {!loading && thread.length === 0 && (
                  <div className="text-center py-12 text-slate-400 text-sm">
                    <p>No messages yet. Use the quick actions or type a message below.</p>
                  </div>
                )}
                {thread.map(msg => <Bubble key={msg._id||msg.id||Math.random()} msg={msg} currentUserId={user?._id} />)}
                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800">
                <div className="flex gap-3">
                  <input value={text} onChange={e => setText(e.target.value)}
                    onKeyDown={e => e.key==='Enter' && !e.shiftKey && text.trim() && send(text.trim())}
                    placeholder={`Message ${collector.name}…`}
                    className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-400 transition"
                  />
                  <button onClick={() => text.trim() && send(text.trim())} disabled={!text.trim()||sending}
                    className="px-4 py-2.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-40 text-white rounded-xl transition-colors">
                    {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">
              Select a collector to start messaging
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
