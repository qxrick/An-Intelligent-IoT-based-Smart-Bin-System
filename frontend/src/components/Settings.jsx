import React, { useState } from 'react'
import { Moon, Sun, Volume2, VolumeX, Bell, Wifi, Save, RefreshCw, GraduationCap, Info } from 'lucide-react'

const Toggle = ({ value, onChange, label, sub }) => (
  <div className="flex items-center justify-between py-4 border-b border-slate-100 dark:border-slate-800 last:border-0">
    <div>
      <p className="text-sm font-600 text-slate-900 dark:text-white">{label}</p>
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
    </div>
    <button onClick={() => onChange(!value)}
      className={`relative w-11 h-6 rounded-full transition-colors duration-200 ${value ? 'bg-brand-500' : 'bg-slate-200 dark:bg-slate-700'}`}>
      <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 ${value ? 'translate-x-5' : ''}`} />
    </button>
  </div>
)

const Section = ({ title, icon: Icon, children }) => (
  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
      <Icon size={17} className="text-brand-500" />
      <h2 className="font-700 text-slate-900 dark:text-white">{title}</h2>
    </div>
    <div className="px-5">{children}</div>
  </div>
)

export default function Settings({ darkMode, setDarkMode, soundEnabled, setSoundEnabled, user }) {
  const [notifFull,    setNotifFull]    = useState(true)
  const [notifWarning, setNotifWarning] = useState(true)
  const [notifLocked,  setNotifLocked]  = useState(true)
  const [autoRefresh,  setAutoRefresh]  = useState(true)
  const [saved,        setSaved]        = useState(false)

  const save = () => { setSaved(true); setTimeout(() => setSaved(false), 2500) }

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-700 text-slate-900 dark:text-white">Settings</h1>
        <p className="text-sm text-slate-500">System preferences and configuration</p>
      </div>

      {/* Project info card */}
      <div className="bg-gradient-to-br from-brand-600 to-brand-800 rounded-2xl p-6 text-white">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
            <GraduationCap size={24} className="text-white" />
          </div>
          <div>
            <h3 className="font-700 text-white leading-tight">An Intelligent IoT-based Smart-bin System</h3>
            <p className="text-brand-200 text-sm mt-1">University of Dodoma (UDOM) · Dodoma, Tanzania</p>
            <p className="text-brand-200 text-xs mt-1">Final Year Project · Group 009</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[
            { label:'Bins', value:'3' },
            { label:'Location', value:'UDOM' },
            { label:'Version', value:'v2.0' },
          ].map(s => (
            <div key={s.label} className="bg-white/10 rounded-xl p-2.5 text-center">
              <p className="text-lg font-700 text-white">{s.value}</p>
              <p className="text-[11px] text-brand-200">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      <Section title="Appearance" icon={Sun}>
        <Toggle value={darkMode} onChange={setDarkMode} label="Dark Mode" sub="Switch between light and dark themes" />
      </Section>

      <Section title="Alerts & Sound" icon={Volume2}>
        <Toggle value={soundEnabled}  onChange={setSoundEnabled}  label="Sound Alerts"        sub="Audio alert for bin events" />
        <Toggle value={notifFull}     onChange={setNotifFull}     label="Full Bin Alert"      sub="Notify when bin reaches 90%+" />
        <Toggle value={notifWarning}  onChange={setNotifWarning}  label="Warning Alert"       sub="Notify when bin reaches 70%+" />
        <Toggle value={notifLocked}   onChange={setNotifLocked}   label="Lock/Unlock Alerts"  sub="Notify when bin is locked or unlocked" />
      </Section>

      <Section title="IoT & MQTT" icon={Wifi}>
        <Toggle value={autoRefresh} onChange={setAutoRefresh} label="Auto Refresh" sub="Automatically update bin data from MQTT" />
        <div className="py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-600 text-slate-900 dark:text-white">MQTT Broker</p>
              <p className="text-xs text-slate-400 font-mono mt-0.5">mqtt://102.223.8.140:1883</p>
            </div>
            <span className="text-xs bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-400 px-2 py-1 rounded-lg font-600">Configured</span>
          </div>
        </div>
        <div className="py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-600 text-slate-900 dark:text-white">Expected Hardware Data</p>
              <p className="text-xs text-slate-400 mt-0.5">ESP32 + Ultrasonic Sensor</p>
            </div>
          </div>
          <pre className="mt-2 text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 rounded-xl p-3 overflow-x-auto">{`{
  "binId": "BIN001",
  "fillLevel": 85,
  "status": "FULL",
  "mqttConnected": true,
  "lastSeen": "timestamp"
}`}</pre>
        </div>
      </Section>

      <Section title="System Information" icon={Info}>
        <div className="py-4 space-y-3">
          {[
            { label:'Project Title',  value:'An Intelligent IoT-based Smart-bin System' },
            { label:'Institution',    value:'University of Dodoma (UDOM)' },
            { label:'Location',       value:'Dodoma, Tanzania' },
            { label:'Bins',           value:'BIN001 · BIN002 · BIN003' },
            { label:'Buildings',      value:'New Block 1 · New Block 2 · New Block 3' },
            { label:'Admin',          value:`${user?.username || 'admin'} (${user?.name || 'Administrator'})` },
            { label:'System Version', value:'v3.0.0 (SMS Gateway Edition)' },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-start justify-between gap-3 text-sm py-1">
              <span className="text-slate-500 dark:text-slate-400 flex-shrink-0">{label}</span>
              <span className="font-600 text-slate-900 dark:text-white text-right">{value}</span>
            </div>
          ))}
        </div>
      </Section>

      <div className="flex justify-end">
        <button onClick={save} className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-600 text-sm transition-all bg-brand-500 hover:bg-brand-600 text-white`}>
          {saved ? <><RefreshCw size={15} className="animate-spin" /> Saved!</> : <><Save size={15} /> Save Settings</>}
        </button>
      </div>

      <div className="text-center text-xs text-slate-300 dark:text-slate-600 pb-4">
        An Intelligent IoT-based Smart-bin System · University of Dodoma (UDOM) · Group 009 · v3.0 SMS Gateway Edition
      </div>
    </div>
  )
}
