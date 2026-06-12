import React from 'react'
import { LayoutDashboard, Trash2, Users, Bell, Wrench, BarChart3, Settings, GraduationCap, Wifi, WifiOff, MessageSquare, Lock, Smartphone, MapPin, Navigation } from 'lucide-react'

const navItems = [
  { id: 'dashboard',      icon: LayoutDashboard, label: 'Dashboard' },
  { id: 'operations',     icon: Trash2,          label: 'Operations' },
  { id: 'collectors',     icon: Users,           label: 'Collectors' },
  { id: 'communications', icon: MessageSquare,   label: 'Communications' },
  { id: 'maintenance',    icon: Wrench,          label: 'Maintenance' },
  { id: 'analytics',      icon: BarChart3,       label: 'Reports' },
  { id: 'settings',       icon: Settings,        label: 'Settings' },
]

function getBinDot(fill, isLocked, isOnline) {
  if (!isOnline) return 'bg-slate-400'
  if (isLocked)  return 'bg-slate-500'
  if (fill >= 90) return 'bg-red-500 animate-pulse'
  if (fill >= 70) return 'bg-yellow-400'
  return 'bg-brand-500'
}

export default function Sidebar({ activePage, setActivePage, sidebarOpen, bins, backendOnline }) {
  return (
    <aside className={`flex flex-col bg-slate-900 dark:bg-slate-950 text-white transition-all duration-300 ease-in-out flex-shrink-0 ${sidebarOpen ? 'w-64' : 'w-16'} border-r border-slate-800`}>

      {/* Logo */}
      <div className={`flex items-center gap-3 px-4 py-5 border-b border-slate-800 ${!sidebarOpen && 'justify-center'}`}>
        <div className="relative flex-shrink-0">
          <div className="w-9 h-9 bg-brand-500 rounded-xl flex items-center justify-center shadow-lg shadow-brand-500/30">
            <GraduationCap size={20} className="text-white" />
          </div>
          <span className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-slate-900 ${backendOnline ? 'bg-green-400 animate-pulse' : 'bg-yellow-400'}`} />
        </div>
        {sidebarOpen && (
          <div className="min-w-0">
            <p className="text-[11px] font-700 text-white leading-tight truncate">IoT Smart-bin System</p>
            <p className="text-[9px] text-slate-400 leading-tight truncate">UDOM · Group 009</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 space-y-1 px-2 overflow-y-auto">
        {sidebarOpen && <p className="text-[10px] uppercase tracking-widest text-slate-500 px-3 pb-2 font-600">Navigation</p>}
        {navItems.map(({ id, icon: Icon, label }) => {
          const isActive = activePage === id
          return (
            <button key={id} onClick={() => setActivePage(id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-500 transition-all duration-200 group relative
                ${isActive ? 'bg-brand-500 text-white shadow-lg shadow-brand-500/25' : 'text-slate-400 hover:text-white hover:bg-slate-800'}
                ${!sidebarOpen && 'justify-center'}`}
              title={!sidebarOpen ? label : undefined}>
              <Icon size={18} className="flex-shrink-0" />
              {sidebarOpen && <span className="truncate">{label}</span>}
              {!sidebarOpen && (
                <span className="absolute left-full ml-2 px-2 py-1 bg-slate-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-50 transition-opacity">
                  {label}
                </span>
              )}
            </button>
          )
        })}

        {/* Live bin status in sidebar */}
        {sidebarOpen && bins.length > 0 && (
          <>
            <div className="pt-4 pb-2">
              <p className="text-[10px] uppercase tracking-widest text-slate-500 px-3 font-600">Live Bins</p>
            </div>
            {bins.map(bin => {
              const isOnline = bin.isOnline || bin.sensorStatus === 'online'
              return (
                <button key={bin.id || bin.binId} onClick={() => setActivePage('operations')}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-all duration-200">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${getBinDot(bin.fill, bin.isLocked, isOnline)}`} />
                  <span className="flex-1 text-left truncate">{bin.name}</span>
                  {bin.isLocked
                    ? <Lock size={11} className="text-slate-500 flex-shrink-0" />
                    : <span className={`font-mono font-600 ${bin.fill >= 90 ? 'text-red-400' : bin.fill >= 70 ? 'text-yellow-400' : 'text-brand-400'}`}>
                        {Math.round(bin.fill)}%
                      </span>
                  }
                </button>
              )
            })}
          </>
        )}
      </nav>

      {/* MQTT status footer */}
      {sidebarOpen && (
        <div className="px-4 py-4 border-t border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            {backendOnline
              ? <><Wifi size={12} className="text-brand-400" /><span>MQTT Connected</span><span className="ml-auto w-2 h-2 bg-brand-400 rounded-full animate-pulse" /></>
              : <><WifiOff size={12} className="text-yellow-400" /><span className="text-yellow-400">Offline Mode</span></>
            }
          </div>
          <p className="text-[10px] text-slate-600 mt-1 truncate">University of Dodoma</p>
        </div>
      )}
    </aside>
  )
}
