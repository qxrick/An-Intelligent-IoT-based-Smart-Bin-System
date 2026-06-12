// Shows MQTT broker connection status in a small bar
import React, { useState, useEffect } from 'react'
import { Wifi, WifiOff, Activity, Loader2 } from 'lucide-react'
import { mqttAPI } from '../api/services'

export default function MqttStatusBar({ backendOnline }) {
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!backendOnline) { setLoading(false); return }
    const check = async () => {
      try {
        const res = await mqttAPI.getStatus()
        setStatus(res.data.data)
      } catch { setStatus(null) }
      finally { setLoading(false) }
    }
    check()
    const t = setInterval(check, 15000)
    return () => clearInterval(t)
  }, [backendOnline])

  if (!backendOnline) return null

  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-500 ${
      status?.connected
        ? 'bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400'
        : 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400'
    }`}>
      {loading
        ? <Loader2 size={11} className="animate-spin" />
        : status?.connected
          ? <><Activity size={11} className="animate-pulse" /><span>MQTT Live</span></>
          : <><WifiOff size={11} /><span>MQTT Offline</span></>
      }
    </div>
  )
}
