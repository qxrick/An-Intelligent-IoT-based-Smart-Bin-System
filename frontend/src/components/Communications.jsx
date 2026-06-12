import React from 'react'
import { Bell, MessageSquare, Smartphone } from 'lucide-react'
import NotificationPanel from './NotificationPanel'
import Messaging from './Messaging'
import SmsGateway from './SmsGateway'

export default function Communications({
  activeTab,
  setActiveTab,
  notifications,
  setNotifications,
  collectors,
  bins,
  messages,
  setMessages,
  addToast,
  user,
  backendOnline
}) {
  const tabs = [
    { id: 'notifications', label: 'System Alerts', icon: Bell },
    { id: 'chat', label: 'Direct Messages', icon: MessageSquare },
    { id: 'sms', label: 'SMS Gateway', icon: Smartphone },
  ]

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950">
      {/* Sub-navigation bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-800 text-slate-900 dark:text-white">Communications Hub</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Monitor automated SMS notifications, alerts, and chat with collectors.</p>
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
        {activeTab === 'notifications' && (
          <NotificationPanel
            notifications={notifications}
            setNotifications={setNotifications}
            backendOnline={backendOnline}
          />
        )}
        {activeTab === 'chat' && (
          <Messaging
            collectors={collectors}
            bins={bins}
            messages={messages}
            setMessages={setMessages}
            addToast={addToast}
            user={user}
            backendOnline={backendOnline}
          />
        )}
        {activeTab === 'sms' && (
          <SmsGateway
            collectors={collectors}
            bins={bins}
            addToast={addToast}
            backendOnline={backendOnline}
          />
        )}
      </div>
    </div>
  )
}
