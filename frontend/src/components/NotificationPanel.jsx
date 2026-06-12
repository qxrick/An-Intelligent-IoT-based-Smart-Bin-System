import React from 'react'
import { Bell, X, CheckCheck, Trash2, AlertTriangle, Info, Lock, Wifi } from 'lucide-react'
import { notifAPI } from '../api/services'

const typeIcon = (type) => {
  if (type === 'bin_full')     return <AlertTriangle size={15} className="text-red-500" />
  if (type === 'sensor_fault') return <Wifi size={15} className="text-orange-500" />
  if (type === 'maintenance')  return <Lock size={15} className="text-blue-500" />
  if (type === 'emergency')    return <AlertTriangle size={15} className="text-red-600" />
  return <Info size={15} className="text-brand-500" />
}

const typeBg = (type) => {
  if (type === 'bin_full')     return 'bg-red-100 dark:bg-red-900/30'
  if (type === 'sensor_fault') return 'bg-orange-100 dark:bg-orange-900/30'
  if (type === 'maintenance')  return 'bg-blue-100 dark:bg-blue-900/30'
  if (type === 'emergency')    return 'bg-red-100 dark:bg-red-900/30'
  return 'bg-brand-100 dark:bg-brand-900/30'
}

export default function NotificationPanel({ notifications, setNotifications, onClose, inline, backendOnline }) {
  const markAllRead = async () => {
    try {
      if (backendOnline) await notifAPI.markAllRead()
    } catch {}
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true, read: true })))
  }

  const clearAll = () => setNotifications([])

  const markRead = async (id) => {
    try {
      if (backendOnline) await notifAPI.markRead(id)
    } catch {}
    setNotifications(prev => prev.map(n => n._id === id || n.id === id ? { ...n, isRead: true, read: true } : n))
  }

  const remove = async (id) => {
    try {
      if (backendOnline) await notifAPI.delete(id)
    } catch {}
    setNotifications(prev => prev.filter(n => n._id !== id && n.id !== id))
  }

  const unread = notifications.filter(n => !n.isRead && !n.read).length

  return (
    <div className={`flex flex-col h-full ${!inline ? 'p-6 max-w-3xl mx-auto' : ''}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Bell size={18} className="text-brand-500" />
          <h2 className="font-700 text-slate-900 dark:text-white">Notifications</h2>
          {unread > 0 && (
            <span className="min-w-[20px] h-5 px-1.5 bg-red-500 text-white text-[10px] font-700 rounded-full flex items-center justify-center">
              {unread}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {unread > 0 && (
            <button onClick={markAllRead} className="text-xs text-brand-500 hover:text-brand-600 font-500 flex items-center gap-1">
              <CheckCheck size={13} /> Mark all read
            </button>
          )}
          {notifications.length > 0 && (
            <button onClick={clearAll} className="text-xs text-slate-400 hover:text-red-500 font-500 flex items-center gap-1">
              <Trash2 size={12} /> Clear all
            </button>
          )}
          {onClose && (
            <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Notification list */}
      <div className="flex-1 overflow-y-auto">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-16 text-slate-400">
            <Bell size={36} className="mb-3 opacity-30" />
            <p className="text-sm font-500">No notifications</p>
            <p className="text-xs mt-1">System alerts will appear here</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50 dark:divide-slate-800">
            {notifications.map((n, i) => {
              const isUnread = !n.isRead && !n.read
              const nId = n._id || n.id || i
              return (
                <div key={nId} className={`flex items-start gap-3 px-5 py-4 transition-colors ${isUnread ? 'bg-brand-50/40 dark:bg-brand-900/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'}`}>
                  {/* Icon */}
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${typeBg(n.type)}`}>
                    {typeIcon(n.type)}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm font-600 ${isUnread ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}>
                        {n.title}
                      </p>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {isUnread && (
                          <button onClick={() => markRead(nId)} className="text-[10px] text-brand-500 hover:text-brand-600 font-500 whitespace-nowrap">
                            Mark read
                          </button>
                        )}
                        <button onClick={() => remove(nId)} className="text-slate-300 hover:text-red-400 transition-colors">
                          <X size={13} />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{n.message || n.text}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <p className="text-[10px] text-slate-300 dark:text-slate-600">
                        {n.createdAt
                          ? new Date(n.createdAt).toLocaleString([], { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' })
                          : n.time
                            ? new Date(n.time).toLocaleString([], { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' })
                            : ''}
                      </p>
                      {n.source === 'mqtt' && (
                        <span className="text-[9px] px-1 py-0.5 bg-brand-100 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 rounded font-600">MQTT</span>
                      )}
                      {n.binId && (
                        <span className="text-[9px] px-1 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 rounded font-600">{n.binId}</span>
                      )}
                    </div>
                  </div>

                  {/* Unread dot */}
                  {isUnread && (
                    <span className="w-2 h-2 rounded-full bg-brand-500 flex-shrink-0 mt-2 animate-pulse" />
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      {notifications.length > 0 && (
        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 text-center">
          <p className="text-xs text-slate-400">
            {unread} unread · {notifications.length} total · UDOM Smart Bin System
          </p>
        </div>
      )}
    </div>
  )
}
