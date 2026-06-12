import React, { useState, useEffect, useCallback } from 'react'
import {
  Smartphone, Wifi, WifiOff, Send, Clock, CheckCircle2, XCircle,
  AlertCircle, RefreshCw, Save, TestTube2, History, MessageSquare,
  Settings, ChevronRight, Loader2, Zap
} from 'lucide-react'
import { smsAPI } from '../api/services'

const QUICK_ACTIONS = [
  { key: 'bin_full',       label: 'Bin Full',              color: 'bg-red-500 hover:bg-red-600',      icon: '🗑️' },
  { key: 'collect_waste',  label: 'Collect Waste',         color: 'bg-orange-500 hover:bg-orange-600',icon: '♻️' },
  { key: 'maintenance',    label: 'Maintenance Required',  color: 'bg-yellow-500 hover:bg-yellow-600',icon: '🔧' },
  { key: 'bin_locked',     label: 'Bin Locked',            color: 'bg-slate-500 hover:bg-slate-600',  icon: '🔒' },
  { key: 'device_offline', label: 'Device Offline',        color: 'bg-purple-500 hover:bg-purple-600',icon: '📡' },
  { key: 'sync_failure',   label: 'Sync Failure',          color: 'bg-pink-500 hover:bg-pink-600',    icon: '⚠️' },
  { key: 'inspection',     label: 'Inspection Required',   color: 'bg-blue-500 hover:bg-blue-600',    icon: '🔍' },
]

const STATUS_BADGE = {
  sent:    'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  failed:  'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  pending: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
}

const inputClass = 'w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-400 transition font-mono'

export default function SmsGateway({ collectors, bins, addToast, backendOnline }) {
  const [gateway,     setGateway]     = useState(null)
  const [history,     setHistory]     = useState([])
  const [stats,       setStats]       = useState(null)
  const [loading,     setLoading]     = useState(true)
  const [saving,      setSaving]      = useState(false)
  const [testing,     setTesting]     = useState(false)
  const [sending,     setSending]     = useState(false)
  const [activeTab,   setActiveTab]   = useState('settings') // settings | history | manual | quick

  // Edit form
  const [form, setForm] = useState({ gatewayIp: '192.168.1.15', gatewayPort: 8080, endpoint: '/send/sms', isEnabled: true })

  // Manual SMS
  const [manualForm, setManualForm] = useState({ collectorId: '', message: '', messageType: 'custom' })

  // Quick action
  const [quickForm, setQuickForm] = useState({ collectorId: '', actionType: '', binId: '' })

  const load = useCallback(async () => {
    if (!backendOnline) { setLoading(false); return }
    try {
      const [gwRes, histRes, statsRes] = await Promise.all([
        smsAPI.getGateway(),
        smsAPI.getHistory({ limit: 50 }),
        smsAPI.getStats(),
      ])
      const gw = gwRes.data.data
      setGateway(gw)
      setForm({ gatewayIp: gw.gatewayIp, gatewayPort: gw.gatewayPort, endpoint: gw.endpoint, isEnabled: gw.isEnabled })
      setHistory(histRes.data.data || [])
      setStats(statsRes.data.data || null)
    } catch {}
    setLoading(false)
  }, [backendOnline])

  useEffect(() => { load() }, [load])

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await smsAPI.updateGateway(form)
      setGateway(res.data.data)
      addToast({ type: 'success', title: 'Settings saved', text: 'SMS Gateway configuration updated' })
    } catch (err) {
      addToast({ type: 'danger', title: 'Save failed', text: err.response?.data?.message || 'Failed to save settings' })
    } finally { setSaving(false) }
  }

  const handleTest = async () => {
    setTesting(true)
    try {
      const res = await smsAPI.test()
      if (res.data.success) {
        addToast({ type: 'success', title: 'Test SMS sent!', text: 'Gateway is working correctly' })
      } else {
        addToast({ type: 'danger', title: 'Test failed', text: res.data.message })
      }
      await load()
    } catch (err) {
      addToast({ type: 'danger', title: 'Test failed', text: err.response?.data?.message || 'Cannot reach SMS Gateway' })
    } finally { setTesting(false) }
  }

  const handleSendManual = async () => {
    if (!manualForm.collectorId || !manualForm.message.trim()) {
      addToast({ type: 'warning', title: 'Missing fields', text: 'Select a collector and enter a message' })
      return
    }
    setSending(true)
    try {
      const res = await smsAPI.send(manualForm)
      if (res.data.success) {
        addToast({ type: 'success', title: 'SMS sent!', text: res.data.message })
        setManualForm({ collectorId: '', message: '', messageType: 'custom' })
        await load()
      } else {
        addToast({ type: 'danger', title: 'Send failed', text: res.data.message })
      }
    } catch (err) {
      addToast({ type: 'danger', title: 'Error', text: err.response?.data?.message || 'Failed to send SMS' })
    } finally { setSending(false) }
  }

  const handleQuickAction = async (actionType) => {
    if (!quickForm.collectorId) {
      addToast({ type: 'warning', title: 'Select collector', text: 'Choose a collector first' })
      return
    }
    setSending(true)
    try {
      const res = await smsAPI.sendQuick({ collectorId: quickForm.collectorId, actionType, binId: quickForm.binId || undefined })
      if (res.data.success) {
        addToast({ type: 'success', title: 'Quick SMS sent!', text: res.data.message })
        await load()
      } else {
        addToast({ type: 'danger', title: 'Failed', text: res.data.message })
      }
    } catch (err) {
      addToast({ type: 'danger', title: 'Error', text: err.response?.data?.message || 'Failed to send quick SMS' })
    } finally { setSending(false) }
  }

  const formatTime = (d) => {
    if (!d) return '—'
    return new Date(d).toLocaleString('en-TZ', { timeZone: 'Africa/Dar_es_Salaam', dateStyle: 'short', timeStyle: 'short' })
  }

  const tabs = [
    { id: 'settings', label: 'Gateway Settings', icon: Settings },
    { id: 'manual',   label: 'Send SMS',          icon: Send },
    { id: 'quick',    label: 'Quick Actions',      icon: Zap },
    { id: 'history',  label: 'SMS History',        icon: History },
  ]

  const gatewayStatusColor = gateway?.lastTestStatus === 'success'
    ? 'text-green-500' : gateway?.lastTestStatus === 'failed'
    ? 'text-red-500' : 'text-slate-400'

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-700 text-slate-900 dark:text-white flex items-center gap-2">
            <Smartphone size={22} className="text-brand-500" /> SMS Gateway
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">Android SMS Gateway — Tanzanian SIM · University of Dodoma</p>
        </div>
        <button onClick={load} className="flex items-center gap-2 px-4 py-2 text-sm bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Stats row */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total SMS', value: stats.total || 0, color: 'text-slate-900 dark:text-white' },
            { label: 'Sent',      value: stats.sent  || 0, color: 'text-green-600 dark:text-green-400' },
            { label: 'Failed',    value: stats.failed|| 0, color: 'text-red-600 dark:text-red-400' },
            { label: 'Pending',   value: stats.pending||0, color: 'text-yellow-600 dark:text-yellow-400' },
          ].map(s => (
            <div key={s.label} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 text-center">
              <p className={`text-2xl font-700 ${s.color}`}>{s.value}</p>
              <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Gateway status banner */}
      {gateway && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            {gateway.lastTestStatus === 'success'
              ? <CheckCircle2 size={20} className="text-green-500" />
              : gateway.lastTestStatus === 'failed'
              ? <XCircle size={20} className="text-red-500" />
              : <AlertCircle size={20} className="text-slate-400" />}
            <div>
              <p className="text-sm font-600 text-slate-900 dark:text-white">
                {gateway.isEnabled ? 'Gateway Enabled' : 'Gateway Disabled'}
              </p>
              <p className={`text-xs font-mono ${gatewayStatusColor}`}>
                http://{gateway.gatewayIp}:{gateway.gatewayPort}{gateway.endpoint}
              </p>
            </div>
          </div>
          <div className="ml-auto flex flex-col text-right">
            <span className="text-xs text-slate-400">Last connection</span>
            <span className="text-xs font-600 text-slate-700 dark:text-slate-300">{formatTime(gateway.lastConnectedAt)}</span>
          </div>
          <div className="flex flex-col text-right">
            <span className="text-xs text-slate-400">Last tested</span>
            <span className="text-xs font-600 text-slate-700 dark:text-slate-300">{formatTime(gateway.lastTestedAt)}</span>
          </div>
          <button onClick={handleTest} disabled={testing || !backendOnline}
            className="flex items-center gap-2 px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-600 rounded-xl disabled:opacity-50 transition">
            {testing ? <Loader2 size={14} className="animate-spin" /> : <TestTube2 size={14} />}
            Test Gateway
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-2xl p-1">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setActiveTab(id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-sm font-600 transition-all
              ${activeTab === id ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}>
            <Icon size={14} /> <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      {/* ── SETTINGS TAB ────────────────────────────────────── */}
      {activeTab === 'settings' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <h2 className="font-700 text-slate-900 dark:text-white flex items-center gap-2">
            <Settings size={16} className="text-brand-500" /> Gateway Configuration
          </h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-600 text-slate-600 dark:text-slate-400 mb-1.5">Gateway IP Address</label>
              <input className={inputClass} value={form.gatewayIp}
                onChange={e => setForm(f => ({ ...f, gatewayIp: e.target.value }))}
                placeholder="192.168.1.15" />
              <p className="text-xs text-slate-400 mt-1">Android phone IP on local network</p>
            </div>
            <div>
              <label className="block text-xs font-600 text-slate-600 dark:text-slate-400 mb-1.5">Port</label>
              <input className={inputClass} type="number" value={form.gatewayPort}
                onChange={e => setForm(f => ({ ...f, gatewayPort: parseInt(e.target.value) }))}
                placeholder="8080" />
            </div>
            <div>
              <label className="block text-xs font-600 text-slate-600 dark:text-slate-400 mb-1.5">API Endpoint</label>
              <input className={inputClass} value={form.endpoint}
                onChange={e => setForm(f => ({ ...f, endpoint: e.target.value }))}
                placeholder="/send/sms" />
            </div>
            <div>
              <label className="block text-xs font-600 text-slate-600 dark:text-slate-400 mb-1.5">Full API URL (preview)</label>
              <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs font-mono text-brand-600 dark:text-brand-400 break-all">
                http://{form.gatewayIp}:{form.gatewayPort}{form.endpoint}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between py-4 border-t border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-sm font-600 text-slate-900 dark:text-white">Enable SMS Gateway</p>
              <p className="text-xs text-slate-400 mt-0.5">Turn off to disable all automatic SMS notifications</p>
            </div>
            <button onClick={() => setForm(f => ({ ...f, isEnabled: !f.isEnabled }))}
              className={`relative w-11 h-6 rounded-full transition-colors duration-200 ${form.isEnabled ? 'bg-brand-500' : 'bg-slate-200 dark:bg-slate-700'}`}>
              <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 ${form.isEnabled ? 'translate-x-5' : ''}`} />
            </button>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-600 text-slate-500 mb-2">Automatic SMS Events</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {[
                'Bin FULL (≥90% fill level)',
                'Bin Locked by Admin',
                'MQTT Connection Lost',
                'Synchronization Failure',
                'Maintenance Request Submitted',
              ].map(event => (
                <div key={event} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <CheckCircle2 size={13} className="text-green-500 flex-shrink-0" /> {event}
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button onClick={handleSave} disabled={saving || !backendOnline}
              className="flex items-center gap-2 px-6 py-2.5 bg-brand-500 hover:bg-brand-600 text-white text-sm font-600 rounded-xl disabled:opacity-50 transition">
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Settings
            </button>
          </div>
        </div>
      )}

      {/* ── MANUAL SMS TAB ───────────────────────────────────── */}
      {activeTab === 'manual' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <h2 className="font-700 text-slate-900 dark:text-white flex items-center gap-2">
            <Send size={16} className="text-brand-500" /> Send Manual SMS
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-600 text-slate-600 dark:text-slate-400 mb-1.5">Select Collector</label>
              <select className={inputClass.replace('font-mono', '')}
                value={manualForm.collectorId}
                onChange={e => setManualForm(f => ({ ...f, collectorId: e.target.value }))}>
                <option value="">— Choose collector —</option>
                {collectors.map(c => (
                  <option key={c._id} value={c._id}>
                    {c.name} · {c.phone} · {c.area || c.assignedArea}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-600 text-slate-600 dark:text-slate-400 mb-1.5">Message Type</label>
              <select className={inputClass.replace('font-mono', '')}
                value={manualForm.messageType}
                onChange={e => setManualForm(f => ({ ...f, messageType: e.target.value }))}>
                <option value="custom">Custom Message</option>
                <option value="bin_full">Bin Full Alert</option>
                <option value="collect_waste">Collect Waste</option>
                <option value="maintenance">Maintenance Required</option>
                <option value="bin_locked">Bin Locked</option>
                <option value="device_offline">Device Offline</option>
                <option value="sync_failure">Sync Failure</option>
                <option value="inspection">Inspection Required</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-600 text-slate-600 dark:text-slate-400 mb-1.5">Message</label>
              <textarea rows={5} className={inputClass.replace('font-mono', '') + ' resize-none'}
                value={manualForm.message}
                onChange={e => setManualForm(f => ({ ...f, message: e.target.value }))}
                placeholder="Type your custom message here..." />
              <p className="text-xs text-slate-400 mt-1">{manualForm.message.length} characters</p>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button onClick={handleSendManual} disabled={sending || !backendOnline}
              className="flex items-center gap-2 px-6 py-2.5 bg-brand-500 hover:bg-brand-600 text-white text-sm font-600 rounded-xl disabled:opacity-50 transition">
              {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Send SMS Now
            </button>
          </div>
        </div>
      )}

      {/* ── QUICK ACTIONS TAB ────────────────────────────────── */}
      {activeTab === 'quick' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <h2 className="font-700 text-slate-900 dark:text-white flex items-center gap-2">
            <Zap size={16} className="text-brand-500" /> Quick Action SMS
          </h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-600 text-slate-600 dark:text-slate-400 mb-1.5">Target Collector</label>
              <select className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-400 transition"
                value={quickForm.collectorId}
                onChange={e => setQuickForm(f => ({ ...f, collectorId: e.target.value }))}>
                <option value="">— Choose collector —</option>
                {collectors.map(c => (
                  <option key={c._id} value={c._id}>{c.name} · {c.phone}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-600 text-slate-600 dark:text-slate-400 mb-1.5">Bin (optional)</label>
              <select className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-400 transition"
                value={quickForm.binId}
                onChange={e => setQuickForm(f => ({ ...f, binId: e.target.value }))}>
                <option value="">Auto-detect from collector</option>
                {bins.map(b => (
                  <option key={b.id || b.binId} value={b.id || b.binId}>{b.name} — {b.location?.building || ''}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <p className="text-xs font-600 text-slate-600 dark:text-slate-400 mb-3">Select Action</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {QUICK_ACTIONS.map(({ key, label, color, icon }) => (
                <button key={key}
                  onClick={() => handleQuickAction(key)}
                  disabled={sending || !backendOnline || !quickForm.collectorId}
                  className={`flex flex-col items-center gap-2 p-4 rounded-2xl text-white font-600 text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed ${color}`}>
                  <span className="text-2xl">{icon}</span>
                  <span className="text-center leading-tight text-xs">{label}</span>
                </button>
              ))}
            </div>
            {!quickForm.collectorId && (
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-3 flex items-center gap-1">
                <AlertCircle size={12} /> Select a collector above before sending
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── HISTORY TAB ──────────────────────────────────────── */}
      {activeTab === 'history' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-700 text-slate-900 dark:text-white flex items-center gap-2">
              <History size={16} className="text-brand-500" /> SMS History
            </h2>
            <span className="text-xs text-slate-400">{history.length} records</span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 text-slate-400">
              <Loader2 size={20} className="animate-spin mr-2" /> Loading…
            </div>
          ) : history.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <MessageSquare size={32} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">No SMS history yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800">
                    {['Collector','Phone','Bin','Message','Date & Time','Status','By'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-600 text-slate-500 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
                  {history.map(log => (
                    <tr key={log._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition">
                      <td className="px-4 py-3 font-600 text-slate-900 dark:text-white whitespace-nowrap">{log.collectorName}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">{log.phoneNumber}</td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{log.assignedBin || '—'}</td>
                      <td className="px-4 py-3 max-w-xs">
                        <p className="text-xs text-slate-600 dark:text-slate-400 truncate" title={log.message}>{log.message}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        <div>{formatTime(log.sentAt || log.createdAt)}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-0.5 rounded-lg text-xs font-600 ${STATUS_BADGE[log.status] || STATUS_BADGE.pending}`}>
                          {log.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">
                        {log.triggeredBy === 'manual' ? log.triggeredByUser : 'Auto'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
