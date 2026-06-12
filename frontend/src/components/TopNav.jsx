import React, { useState, useEffect } from 'react'
import { Menu, Bell, Sun, Moon, Volume2, VolumeX, ChevronRight, LogOut, User } from 'lucide-react'

const PAGE_LABELS = {
  dashboard:'Dashboard', bins:'Bin Monitoring', collectors:'Garbage Collectors',
  messaging:'Messaging', notifications:'Notifications', maintenance:'Maintenance',
  analytics:'Reports', settings:'Settings',
}

export default function TopNav({ sidebarOpen, setSidebarOpen, darkMode, setDarkMode, unreadCount, notifOpen, setNotifOpen, soundEnabled, setSoundEnabled, activePage, user, logout, backendOnline }) {
  const [time, setTime] = useState(new Date())
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  useEffect(() => { const t = setInterval(() => setTime(new Date()), 1000); return () => clearInterval(t) }, [])

  const fmt     = time.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit', second:'2-digit' })
  const dateFmt = time.toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric', year:'numeric' })
  const initials = (user?.name || user?.username || 'AD').charAt(0).toUpperCase()

  return (
    <header className="h-16 flex items-center gap-4 px-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex-shrink-0 z-30">
      <button onClick={() => setSidebarOpen(v => !v)} className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
        <Menu size={20} />
      </button>

      {/* Breadcrumb */}
      <div className="flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400">
        <span className="hidden sm:block text-xs">UDOM SmartBin</span>
        <ChevronRight size={14} className="hidden sm:block" />
        <span className="font-600 text-slate-900 dark:text-white text-sm">{PAGE_LABELS[activePage] || activePage}</span>
      </div>

      <div className="flex-1" />

      {/* Backend/MQTT status */}
      <div className={`hidden md:flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-500 ${backendOnline ? 'bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400' : 'bg-yellow-50 dark:bg-yellow-900/20 text-yellow-600 dark:text-yellow-400'}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${backendOnline ? 'bg-brand-400 animate-pulse' : 'bg-yellow-400'}`} />
        <span>{backendOnline ? 'MQTT Live' : 'Offline Mode'}</span>
      </div>

      {/* Clock */}
      <div className="hidden lg:flex flex-col items-end text-xs leading-tight">
        <span className="font-mono font-600 text-brand-600 dark:text-brand-400 tabular-nums">{fmt}</span>
        <span className="text-slate-400">{dateFmt}</span>
      </div>

      {/* Sound toggle */}
      <button onClick={() => setSoundEnabled(v => !v)} className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors" title={soundEnabled ? 'Disable alerts' : 'Enable alerts'}>
        {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
      </button>

      {/* Dark mode */}
      <button onClick={() => setDarkMode(v => !v)} className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
        {darkMode ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      {/* Notifications bell */}
      <button onClick={() => setNotifOpen(v => !v)} className="relative p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] font-700 rounded-full flex items-center justify-center animate-bounce">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* User avatar + menu */}
      <div className="relative">
        <button onClick={() => setUserMenuOpen(v => !v)} className="w-8 h-8 bg-brand-500 rounded-full flex items-center justify-center text-white text-sm font-700 hover:bg-brand-600 transition-colors">
          {initials}
        </button>
        {userMenuOpen && (
          <div className="absolute right-0 top-full mt-2 w-52 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden z-50">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700">
              <p className="text-sm font-600 text-slate-900 dark:text-white">{user?.name || 'Admin'}</p>
              <p className="text-xs text-slate-400">@{user?.username || 'admin'} · {user?.role}</p>
            </div>
            <button onClick={() => setUserMenuOpen(false)} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
              <User size={15} /> My Profile
            </button>
            <button onClick={() => { setUserMenuOpen(false); logout() }} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
              <LogOut size={15} /> Sign Out
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
