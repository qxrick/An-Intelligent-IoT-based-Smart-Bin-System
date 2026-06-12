import React from 'react'
import { AlertTriangle, CheckCircle, Info, Lock, X } from 'lucide-react'

export default function NotificationToast({ toast }) {
  const styles = {
    danger:  { bg: 'bg-red-500',    icon: AlertTriangle },
    warning: { bg: 'bg-yellow-500', icon: AlertTriangle },
    success: { bg: 'bg-brand-500',  icon: CheckCircle },
    info:    { bg: 'bg-blue-500',   icon: Info },
    lock:    { bg: 'bg-slate-600',  icon: Lock },
  }
  const { bg, icon: Icon } = styles[toast.type] || styles.info

  return (
    <div className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-2xl text-white shadow-2xl max-w-sm notification-slide ${bg}`}>
      <Icon size={18} className="flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-700 leading-tight">{toast.title}</p>
        {toast.text && <p className="text-xs opacity-80 mt-0.5 line-clamp-2">{toast.text}</p>}
      </div>
    </div>
  )
}
