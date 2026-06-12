import React from 'react'
import { Trash2, Navigation, MapPin } from 'lucide-react'
import BinMonitoring from './BinMonitoring'
import BinMapView from './BinMapView'
import LocationManagement from './LocationManagement'

export default function Operations({
  activeTab,
  setActiveTab,
  bins,
  setBins,
  addNotification,
  addToast,
  backendOnline,
  mqttConnected
}) {
  const tabs = [
    { id: 'monitoring', label: 'Bin Monitoring', icon: Trash2 },
    { id: 'map', label: 'Live Map', icon: Navigation },
    { id: 'locations', label: 'Locations', icon: MapPin },
  ]

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950">
      {/* Sub-navigation bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-800 text-slate-900 dark:text-white">Operations Control</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Manage bins, real-time tracking, and UDOM geofenced locations.</p>
        </div>
        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex-wrap">
          {tabs.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-600 transition-all duration-200 ${
                  isActive
                    ? 'bg-white dark:bg-slate-700 text-brand-600 dark:text-white shadow-md'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'monitoring' && (
          <BinMonitoring
            bins={bins}
            setBins={setBins}
            addNotification={addNotification}
            addToast={addToast}
            backendOnline={backendOnline}
            mqttConnected={mqttConnected}
          />
        )}
        {activeTab === 'map' && (
          <BinMapView
            backendOnline={backendOnline}
            addToast={addToast}
          />
        )}
        {activeTab === 'locations' && (
          <LocationManagement
            addToast={addToast}
            backendOnline={backendOnline}
          />
        )}
      </div>
    </div>
  )
}
