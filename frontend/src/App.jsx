// ── App.jsx — Real Backend Connected Version ──────────────────
import React, { useState, useEffect, useCallback, useRef } from 'react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { connectSocket, getSocket } from './api/socket'
import { binAPI, notifAPI, collectorAPI, messageAPI, locationAPI } from './api/services'

import LoginPage         from './components/LoginPage.jsx'
import Sidebar           from './components/Sidebar.jsx'
import TopNav            from './components/TopNav.jsx'
import Dashboard         from './components/Dashboard.jsx'
import Operations        from './components/Operations.jsx'
import Collectors        from './components/Collectors.jsx'
import Communications    from './components/Communications.jsx'
import Maintenance       from './components/Maintenance.jsx'
import Analytics         from './components/Analytics.jsx'
import Settings          from './components/Settings.jsx'
import NotificationPanel from './components/NotificationPanel.jsx'
import NotificationToast from './components/NotificationToast.jsx'
import LoadingScreen        from './components/LoadingScreen.jsx'

// ── Inner app (only renders when authenticated) ───────────────
function AppInner() {
  const { user, logout }             = useAuth()
  const [darkMode,    setDarkMode]   = useState(() => localStorage.getItem('sb_dark') === 'true')
  const [activePage,  setActivePage] = useState('dashboard')
  const [operationsTab, setOperationsTab] = useState('monitoring')
  const [communicationsTab, setCommunicationsTab] = useState('notifications')
  const [sidebarOpen, setSidebarOpen]= useState(true)
  const [soundEnabled,setSoundEnabled]= useState(() => localStorage.getItem('sb_sound') === 'true')

  const navigateTo = useCallback((page, subtab) => {
    setActivePage(page)
    if (page === 'operations' && subtab) {
      setOperationsTab(subtab)
    }
    if (page === 'communications' && subtab) {
      setCommunicationsTab(subtab)
    }
  }, [])

  // ── Data state ────────────────────────────────────────────
  const [bins,         setBins]        = useState([])
  const [collectors,   setCollectors]  = useState([])
  const [messages,     setMessages]    = useState([])
  const [notifications,setNotifications]= useState([])
  const [toasts,       setToasts]      = useState([])
  const [notifOpen,    setNotifOpen]   = useState(false)
  const [loading,      setLoading]     = useState(true)
  const [backendOnline,setBackendOnline]= useState(true)
  const [mqttConnected,setMqttConnected]= useState(true)

  const audioCtxRef = useRef(null)

  // Persist preferences
  useEffect(() => { localStorage.setItem('sb_dark', darkMode)  }, [darkMode])
  useEffect(() => { localStorage.setItem('sb_sound', soundEnabled) }, [soundEnabled])

  // ── Play alert sound ──────────────────────────────────────
  const playAlert = useCallback(() => {
    if (!soundEnabled) return
    try {
      if (!audioCtxRef.current)
        audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)()
      const ctx  = audioCtxRef.current
      const osc  = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.frequency.setValueAtTime(880, ctx.currentTime)
      osc.frequency.setValueAtTime(660, ctx.currentTime + 0.15)
      gain.gain.setValueAtTime(0.3, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4)
      osc.start(); osc.stop(ctx.currentTime + 0.4)
    } catch {}
  }, [soundEnabled])

  // ── Toast system ──────────────────────────────────────────
  const addToast = useCallback((toast) => {
    const id = Date.now()
    setToasts(t => [...t, { ...toast, id }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 5000)
  }, [])

  // ── Add local notification (from socket events) ───────────
  const addNotification = useCallback((notif) => {
    setNotifications(n => [{ ...notif, _id: Date.now(), createdAt: new Date(), isRead: false }, ...n])
    addToast({ type: notif.severity === 'critical' ? 'danger' : 'warning', title: notif.title, text: notif.message })
    playAlert()
  }, [addToast, playAlert])

  // ── Normalise bin from backend → UI shape ─────────────────
  const normBin = (b) => ({
    _id:          b._id,
    id:           b.binId,
    binId:        b.binId,
    mac:          b.mac,
    clientId:     b.clientId || '',
    name:         b.name,
    location:     b.location?.building || b.location?.address || 'UDOM Campus',
    // Raw location object (GPS coords + validation)
    locationRaw:          b.location,
    locationStatus:       b.locationStatus       || 'unknown',
    detectedLocationName: b.detectedLocationName || '',
    detectedLocationCode: b.detectedLocationCode || '',
    locationDistanceM:    b.locationDistanceM    ?? 0,
    locationCheckedAt:    b.locationCheckedAt,
    fill:         b.fillLevel   ?? 0,
    status:       b.binStatus,
    mqttStatus:   b.mqttStatus,
    sensorStatus: b.sensorStatus,
    isOnline:     b.isOnline    ?? false,
    isLocked:     b.isLocked    ?? false,
    lockReason:   b.lockReason  || '',
    lockedAt:     b.lockedAt,
    syncStatus:   b.syncStatus  || 'waiting',
    lastUpdated:  b.lastUpdated ? new Date(b.lastUpdated) : new Date(),
    lastMqttSeen: b.lastMqttSeen,
    assignedCollector: b.assignedCollector,
  })

  // ── Normalise collector ───────────────────────────────────
  const normCollector = (c) => ({
    _id:         c._id,
    id:          c._id,
    name:        c.name,
    phone:       c.phone,
    email:       c.email,
    area:        c.assignedArea,
    shift:       `${c.shiftStart} – ${c.shiftEnd}`,
    status:      c.status === 'active' ? 'Active' : c.status === 'offline' ? 'Offline' : c.status,
    isOnline:    c.isOnline,
    assignedBins:(c.assignedBins || []).map(b => b.binId || b._id || b),
    tripsCompleted: c.tripsCompleted,
    rating:      c.rating,
  })

  // ── Initial data fetch ────────────────────────────────────
  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true)
      try {
        const [binsRes, collectorsRes, notifsRes] = await Promise.all([
          binAPI.getAll(),
          collectorAPI.getAll(),
          notifAPI.getAll({ limit: 50 }),
        ])
        setBins(binsRes.data.data.map(normBin))
        setCollectors(collectorsRes.data.data.map(normCollector))
        setNotifications(notifsRes.data.data || [])
        setBackendOnline(true)
      } catch (err) {
        console.warn('Backend offline — running in offline mode:', err.message)
        setBackendOnline(false)
        // Fallback demo data so UI still works
        setBins([
          { _id:'1', id:'BIN001', binId:'BIN001', name:'Bin 1', location:'New Block 1, UDOM', fill:34, isLocked:false, lockReason:'', status:'empty',      sensorStatus:'offline', isOnline:false, syncStatus:'waiting', lastUpdated:new Date() },
          { _id:'2', id:'BIN002', binId:'BIN002', name:'Bin 2', location:'New Block 2, UDOM', fill:72, isLocked:false, lockReason:'', status:'half_full',  sensorStatus:'offline', isOnline:false, syncStatus:'waiting', lastUpdated:new Date() },
          { _id:'3', id:'BIN003', binId:'BIN003', name:'Bin 3', location:'New Block 3, UDOM', fill:91, isLocked:false, lockReason:'', status:'full',       sensorStatus:'offline', isOnline:false, syncStatus:'waiting', lastUpdated:new Date() },
        ])
        setCollectors([
          { _id:'c1', id:'c1', name:'Amina Hassan', phone:'+255712345678', email:'amina@smartbin.co.tz', area:'Zone A', shift:'06:00 – 14:00', status:'Active', isOnline:true,  assignedBins:['BIN001','BIN002'] },
          { _id:'c2', id:'c2', name:'Juma Salim',   phone:'+255756789012', email:'juma@smartbin.co.tz',  area:'Zone B', shift:'14:00 – 22:00', status:'Active', isOnline:true,  assignedBins:['BIN003'] },
          { _id:'c3', id:'c3', name:'Fatuma Ally',  phone:'+255789234567', email:'fatuma@smartbin.co.tz',area:'Zone C', shift:'22:00 – 06:00', status:'Offline',isOnline:false, assignedBins:[] },
        ])
      } finally {
        setLoading(false)
      }
    }
    fetchAll()
  }, [])

  // ── Socket.IO real-time events ────────────────────────────
  useEffect(() => {
    // ── CRITICAL: connectSocket() must be called here to initialise the
    //   socket. Without this call, getSocket() always returns null and
    //   every listener below is silently lost.
    const socket = connectSocket()
    if (!socket) {
      console.error('❌ Socket.IO: connectSocket() returned null — real-time events disabled')
      return
    }

    console.log('📡 Registering Socket.IO event listeners…')

    // ── Live bin update: ESP32 → MQTT → backend → socket.io → here ──
    const onBinUpdate = (data) => {
      console.log('📦 [socket] bin_update received:', data.binId, '| fill:', data.fillLevel, '| online:', data.isOnline)
      setBins(prev => {
        let found = false
        const updated = prev.map(b => {
          // Match by binId (primary key used by backend emitBinUpdate)
          if (b.id !== data.binId && b.binId !== data.binId) return b
          found = true
          return { ...b,
            fill:                 data.fillLevel            ?? b.fill,
            status:               data.binStatus            ?? b.status,
            mqttStatus:           data.mqttStatus           ?? b.mqttStatus,
            sensorStatus:         data.sensorStatus         ?? b.sensorStatus,
            clientId:             data.clientId             ?? b.clientId,
            mac:                  data.mac                  ?? b.mac,
            isOnline:             data.isOnline             != null ? data.isOnline : b.isOnline,
            syncStatus:           data.syncStatus           ?? b.syncStatus,
            lastMqttSeen:         data.lastMqttSeen         ?? b.lastMqttSeen,
            // GPS + location validation
            locationRaw:          data.location             ?? b.locationRaw,
            locationStatus:       data.locationStatus       ?? b.locationStatus,
            detectedLocationName: data.detectedLocationName ?? b.detectedLocationName,
            detectedLocationCode: data.detectedLocationCode ?? b.detectedLocationCode,
            locationDistanceM:    data.locationDistanceM    ?? b.locationDistanceM,
            locationCheckedAt:    data.locationCheckedAt    ?? b.locationCheckedAt,
            lastUpdated:  new Date(),
          }
        })

        // If this binId isn't in our list yet, fetch it from the API
        if (!found && data.binId) {
          console.log('🆕 Unknown bin in bin_update, fetching from API:', data.binId)
          binAPI.getOne(data.binId).then(res => {
            const nb = normBin(res.data.data)
            setBins(current => {
              if (current.some(b => b.id === nb.id)) return current
              return [...current, nb]
            })
          }).catch(() => {
            // API failed — build a minimal entry directly from socket payload
            console.warn('⚠️  API fetch failed, building bin from socket payload:', data.binId)
            const nb = {
              _id:                  data._id || data.binId,
              id:                   data.binId,
              binId:                data.binId,
              mac:                  data.mac || '',
              clientId:             data.clientId || '',
              name:                 data.name || data.binId,
              location:             data.location?.building || data.location?.address || 'UDOM Campus',
              locationRaw:          data.location,
              locationStatus:       data.locationStatus       || 'unknown',
              detectedLocationName: data.detectedLocationName || '',
              detectedLocationCode: data.detectedLocationCode || '',
              locationDistanceM:    data.locationDistanceM    ?? 0,
              fill:                 data.fillLevel  ?? 0,
              status:               data.binStatus  || 'empty',
              mqttStatus:           data.mqttStatus || 'AVAILABLE',
              sensorStatus:         data.sensorStatus || 'online',
              isOnline:             data.isOnline    ?? true,
              isLocked:             false,
              lockReason:           '',
              syncStatus:           data.syncStatus  || 'synced',
              lastUpdated:          new Date(),
              lastMqttSeen:         data.lastMqttSeen,
            }
            setBins(current => {
              if (current.some(b => b.id === nb.id)) return current
              return [...current, nb]
            })
          })
        }

        return updated
      })
    }

    // ── New bin auto-discovered via MQTT ─────────────────────────
    const onNewBin = (data) => {
      console.log('🆕 [socket] new_bin received:', data.binId, data.name)
      setBins(prev => {
        if (prev.some(b => b.id === data.binId || b.binId === data.binId)) return prev
        const nb = {
          _id:                  data._id || data.binId,
          id:                   data.binId,
          binId:                data.binId,
          mac:                  data.mac || '',
          clientId:             data.clientId || '',
          name:                 data.name || data.binId,
          location:             data.location?.building || data.location?.address || 'UDOM Campus',
          locationRaw:          data.location,
          locationStatus:       data.locationStatus       || 'unknown',
          detectedLocationName: data.detectedLocationName || '',
          detectedLocationCode: data.detectedLocationCode || '',
          locationDistanceM:    data.locationDistanceM    ?? 0,
          fill:                 data.fillLevel  ?? 0,
          status:               data.binStatus  || 'empty',
          mqttStatus:           data.mqttStatus || 'AVAILABLE',
          sensorStatus:         data.sensorStatus || 'online',
          isOnline:             data.isOnline    ?? true,
          isLocked:             false,
          lockReason:           '',
          syncStatus:           data.syncStatus  || 'synced',
          lastUpdated:          new Date(),
          lastMqttSeen:         data.lastMqttSeen,
        }
        return [...prev, nb]
      })
    }

    // ── Incoming alert/notification ───────────────────────────────
    const onNewAlert = (notif) => {
      console.log('🔔 [socket] new_alert received:', notif.title)
      addNotification(notif)
    }

    // ── Collector status change ───────────────────────────────────
    const onCollectorStatus = ({ collectorId, isOnline }) => {
      console.log('👤 [socket] collector_status_update:', collectorId, isOnline)
      setCollectors(prev => prev.map(c =>
        (c._id === collectorId || c.id === collectorId)
          ? { ...c, isOnline, status: isOnline ? 'Active' : 'Offline' }
          : c
      ))
    }

    // ── Incoming message ──────────────────────────────────────────
    const onNewMessage = (msg) => {
      console.log('💬 [socket] new_message received from:', msg.sender?.name)
      setMessages(prev => [...prev, msg])
      addToast({ type: 'info', title: `Message from ${msg.sender?.name || 'System'}`, text: msg.body?.slice(0, 60) })
    }

    // ── New notification pushed from backend ──────────────────────
    const onNewNotification = (notif) => {
      console.log('🔔 [socket] new_notification received:', notif.title)
      setNotifications(prev => [notif, ...prev])
      addToast({ type: 'warning', title: notif.title, text: notif.message })
      playAlert()
    }

    // ── MQTT command response from hardware ───────────────────────
    const onSystemAlert = (data) => {
      console.log('⚙️  [socket] system_alert received:', data.type)
      if (data.type === 'command_response') {
        const status = data.response?.status === 'ok' ? 'success' : 'info'
        addToast({ type: status, title: `${data.binName || data.mac} responded`, text: data.response?.message || JSON.stringify(data.response) })
      }
    }

    // ── MQTT broker connection status ─────────────────────────────
    const onMqttStatus = (data) => {
      console.log('📡 [socket] mqtt_status received:', data)
      setMqttConnected(data.connected ?? true)
      if (!data.connected) {
        setBins(prev => prev.map(b => ({ ...b, isOnline: false, syncStatus: 'disconnected' })))
      }
    }

    // Register all listeners
    socket.on('bin_update',              onBinUpdate)
    socket.on('new_bin',                 onNewBin)
    socket.on('new_alert',               onNewAlert)
    socket.on('collector_status_update', onCollectorStatus)
    socket.on('new_message',             onNewMessage)
    socket.on('new_notification',        onNewNotification)
    socket.on('system_alert',            onSystemAlert)
    socket.on('mqtt_status',             onMqttStatus)

    console.log('✅ Socket.IO event listeners registered')

    return () => {
      socket.off('bin_update',              onBinUpdate)
      socket.off('new_bin',                 onNewBin)
      socket.off('new_alert',               onNewAlert)
      socket.off('collector_status_update', onCollectorStatus)
      socket.off('new_message',             onNewMessage)
      socket.off('new_notification',        onNewNotification)
      socket.off('system_alert',            onSystemAlert)
      socket.off('mqtt_status',             onMqttStatus)
    }
  }, [addNotification, addToast, playAlert])

  // ── Offline simulation (only when backend is offline) ─────
  useEffect(() => {
    if (backendOnline) return  // backend is live — no simulation needed
    const interval = setInterval(() => {
      setBins(prev => prev.map(bin => {
        if (bin.isLocked) return bin  // don't simulate locked bins
        const newFill = Math.min(100, Math.max(0, bin.fill + (Math.random() - 0.3) * 4))
        if (bin.fill < 95 && newFill >= 95)
          addNotification({ title: `${bin.name} is FULL`, message: `${bin.name} at ${bin.location} has reached capacity.`, severity: 'critical', type: 'bin_full' })
        return { ...bin, fill: Math.round(newFill*10)/10, lastUpdated: new Date() }
      }))
    }, 500)
    return () => clearInterval(interval)
  }, [backendOnline, addNotification])

  const unreadCount = notifications.filter(n => !n.isRead && !n.read).length

  if (loading) return <LoadingScreen />

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 font-sans">
        <Sidebar activePage={activePage} setActivePage={setActivePage} sidebarOpen={sidebarOpen} bins={bins} backendOnline={backendOnline} />
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <TopNav
            sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen}
            darkMode={darkMode}       setDarkMode={setDarkMode}
            unreadCount={unreadCount} notifOpen={notifOpen} setNotifOpen={setNotifOpen}
            soundEnabled={soundEnabled} setSoundEnabled={setSoundEnabled}
            activePage={activePage}   user={user}           logout={logout}
            backendOnline={backendOnline}
          />
          <main className="flex-1 overflow-y-auto relative">
            {activePage === 'dashboard'     && <Dashboard          bins={bins} collectors={collectors} notifications={notifications} setActivePage={navigateTo} backendOnline={backendOnline} mqttConnected={mqttConnected} />}
            {activePage === 'operations'    && <Operations         activeTab={operationsTab} setActiveTab={setOperationsTab} bins={bins} setBins={setBins} addNotification={addNotification} addToast={addToast} backendOnline={backendOnline} mqttConnected={mqttConnected} />}
            {activePage === 'collectors'    && <Collectors         collectors={collectors} setCollectors={setCollectors} bins={bins} addToast={addToast} backendOnline={backendOnline} />}
            {activePage === 'communications'&& <Communications     activeTab={communicationsTab} setActiveTab={setCommunicationsTab} notifications={notifications} setNotifications={setNotifications} collectors={collectors} bins={bins} messages={messages} setMessages={setMessages} addToast={addToast} user={user} backendOnline={backendOnline} />}
            {activePage === 'maintenance'   && <Maintenance        bins={bins} addToast={addToast} backendOnline={backendOnline} />}
            {activePage === 'analytics'     && <Analytics          bins={bins} collectors={collectors} backendOnline={backendOnline} />}
            {activePage === 'settings'      && <Settings           darkMode={darkMode} setDarkMode={setDarkMode} soundEnabled={soundEnabled} setSoundEnabled={setSoundEnabled} user={user} />}
          </main>
        </div>

        {notifOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div className="absolute inset-0 bg-black/30 dark:bg-black/50" onClick={() => setNotifOpen(false)} />
            <div className="relative w-96 bg-white dark:bg-slate-900 shadow-2xl flex flex-col notification-slide">
              <NotificationPanel notifications={notifications} setNotifications={setNotifications} onClose={() => setNotifOpen(false)} inline backendOnline={backendOnline} />
            </div>
          </div>
        )}

        <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 items-end pointer-events-none">
          {toasts.map(t => <NotificationToast key={t.id} toast={t} />)}
        </div>
      </div>
    </div>
  )
}

// ── Root with providers ───────────────────────────────────────
function AppWithAuth() {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (!isAuthenticated) return <LoginPage />
  return <AppInner />
}

export default function App() {
  return (
    <AuthProvider>
      <AppWithAuth />
    </AuthProvider>
  )
}
