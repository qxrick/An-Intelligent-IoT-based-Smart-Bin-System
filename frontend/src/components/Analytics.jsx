import React, { useState, useEffect } from 'react'
import { AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { TrendingUp, Award, BarChart2, Loader2, RefreshCw, Lock, Wifi, AlertTriangle } from 'lucide-react'
import { analyticsAPI } from '../api/services'

const COLORS = ['#0db67e','#3b82f6','#ef4444','#f59e0b']
const BINS   = ['Bin 1 (New Block 1)','Bin 2 (New Block 2)','Bin 3 (New Block 3)']

const ChartCard = ({ title, children }) => (
  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
    <h3 className="font-700 text-slate-900 dark:text-white mb-4">{title}</h3>
    {children}
  </div>
)

const makeFallbackTrends = (bins) => {
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
  return {
    labels: days,
    datasets: bins.map(b => ({ binId: b.id||b.binId, name: b.name, data: days.map(() => Math.round(Math.random()*60+20)) }))
  }
}

export default function Analytics({ bins, collectors, backendOnline }) {
  const [overview,  setOverview]  = useState(null)
  const [trends,    setTrends]    = useState(null)
  const [collPerf,  setCollPerf]  = useState([])
  const [weekly,    setWeekly]    = useState(null)
  const [loading,   setLoading]   = useState(true)

  const load = async () => {
    setLoading(true)
    if (backendOnline) {
      try {
        const [ov, tr, cp, wk] = await Promise.all([
          analyticsAPI.getOverview(),
          analyticsAPI.getFillTrends(),
          analyticsAPI.getCollectorPerf(),
          analyticsAPI.getWeeklyReport(),
        ])
        setOverview(ov.data.data)
        setTrends(tr.data.data)
        setCollPerf(cp.data.data || [])
        setWeekly(wk.data.data)
      } catch {}
    } else {
      setOverview({
        totalBins:    bins.length,
        fullBins:     bins.filter(b=>b.fill>=90).length,
        avgFill:      Math.round(bins.reduce((a,b)=>a+b.fill,0)/Math.max(bins.length,1)),
        offlineBins:  bins.filter(b=>!b.isOnline).length,
        totalAlerts:  4,
        activeCollectors: collectors.filter(c=>c.status==='Active'||c.status==='active').length,
        pendingMaintenance: 2,
        binStatusBreakdown: {
          empty:       bins.filter(b=>!b.isLocked&&b.fill<=40).length,
          half_full:   bins.filter(b=>!b.isLocked&&b.fill>40&&b.fill<=70).length,
          nearly_full: bins.filter(b=>!b.isLocked&&b.fill>70&&b.fill<90).length,
          full:        bins.filter(b=>!b.isLocked&&b.fill>=90).length,
          locked:      bins.filter(b=>b.isLocked).length,
        }
      })
      setTrends(makeFallbackTrends(bins))
      setCollPerf(collectors.map(c=>({ name:c.name, tripsCompleted:c.tripsCompleted||Math.round(Math.random()*20+5), onTimeRate:Math.round(85+Math.random()*15), rating:c.rating||4.5 })))
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [backendOnline])

  const areaData = trends?.labels?.map((day, i) => {
    const pt = { day }
    trends.datasets?.forEach(ds => { pt[ds.name] = ds.data[i] })
    return pt
  }) || []

  const pieData = overview ? [
    { name:'Empty',       value: overview.binStatusBreakdown?.empty       || 0, color: COLORS[0] },
    { name:'Half Full',   value: overview.binStatusBreakdown?.half_full   || 0, color: COLORS[1] },
    { name:'Nearly Full', value: overview.binStatusBreakdown?.nearly_full || 0, color: COLORS[3] },
    { name:'Full',        value: overview.binStatusBreakdown?.full        || 0, color: COLORS[2] },
    { name:'Locked',      value: overview.binStatusBreakdown?.locked      || 0, color: '#64748b'  },
  ].filter(d => d.value > 0) : []

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 size={28} className="animate-spin text-brand-400" />
    </div>
  )

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-700 text-slate-900 dark:text-white">Reports & Analytics</h1>
          <p className="text-sm text-slate-500">University of Dodoma (UDOM) · {backendOnline ? 'Live data from MongoDB' : 'Simulated data'}</p>
        </div>
        <button onClick={load} className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {/* Stat summary */}
      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label:'Total Bins',          value: overview.totalBins,          icon: BarChart2,    color:'bg-brand-50 dark:bg-brand-900/20 text-brand-500' },
            { label:'Current Avg Fill',    value:`${overview.avgFill}%`,       icon: TrendingUp,   color:'bg-blue-50 dark:bg-blue-900/20 text-blue-500' },
            { label:'Full Bins Now',       value: overview.fullBins,           icon: AlertTriangle,color:'bg-red-50 dark:bg-red-900/20 text-red-500' },
            { label:'Active Collectors',   value: overview.activeCollectors,   icon: Award,        color:'bg-purple-50 dark:bg-purple-900/20 text-purple-500' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}><Icon size={20} /></div>
              <div><p className="text-xs font-600 text-slate-400">{label}</p><p className="text-2xl font-700 text-slate-900 dark:text-white">{value}</p></div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Fill trends */}
        <ChartCard title="Weekly Bin Fill Levels (%) — UDOM">
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={areaData} margin={{ top:5, right:10, left:-20, bottom:0 }}>
              <defs>
                {COLORS.map((c,i) => (
                  <linearGradient key={i} id={`g${i}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor={c} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={c} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="day" tick={{ fontSize:11, fill:'#94a3b8' }} />
              <YAxis tick={{ fontSize:11, fill:'#94a3b8' }} domain={[0,100]} />
              <Tooltip contentStyle={{ borderRadius:12, border:'1px solid #e2e8f0', fontSize:12 }} />
              <Legend iconSize={10} wrapperStyle={{ fontSize:11 }} />
              {trends?.datasets?.map((ds, i) => (
                <Area key={ds.binId} type="monotone" dataKey={ds.name} stroke={COLORS[i]} fill={`url(#g${i})`} strokeWidth={2} dot={false} />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Status pie */}
        <ChartCard title="Current Bin Status Distribution">
          {pieData.length > 0 ? (
            <div className="flex items-center gap-4">
              <ResponsiveContainer width="50%" height={180}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={4} dataKey="value">
                    {pieData.map((e,i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius:12, border:'1px solid #e2e8f0', fontSize:12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-2.5">
                {pieData.map(d => (
                  <div key={d.name}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background:d.color }} />
                        <span className="text-slate-600 dark:text-slate-300">{d.name}</span>
                      </div>
                      <span className="font-700 text-slate-900 dark:text-white">{d.value}</span>
                    </div>
                    <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width:`${(d.value/Math.max(bins.length,1))*100}%`, background:d.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-40 text-slate-400 text-sm">No data yet</div>
          )}
        </ChartCard>

        {/* Weekly alerts */}
        {weekly && (
          <ChartCard title="Weekly Activity Report">
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={weekly.dailyBreakdown||[]} margin={{ top:5, right:10, left:-20, bottom:0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="day" tick={{ fontSize:11, fill:'#94a3b8' }} />
                <YAxis tick={{ fontSize:11, fill:'#94a3b8' }} />
                <Tooltip contentStyle={{ borderRadius:12, border:'1px solid #e2e8f0', fontSize:12 }} />
                <Bar dataKey="alerts" name="Alerts" fill="#0db67e" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
            <div className="grid grid-cols-3 gap-3 mt-3">
              {[
                { label:'Full Bin Events', value: weekly.fullBinEvents||0 },
                { label:'Total Alerts',    value: weekly.totalAlerts||0 },
                { label:'Maintenance',     value: weekly.maintenanceTasks||0 },
              ].map(s => (
                <div key={s.label} className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3 text-center">
                  <p className="text-xl font-700 text-slate-900 dark:text-white">{s.value}</p>
                  <p className="text-xs text-slate-400">{s.label}</p>
                </div>
              ))}
            </div>
          </ChartCard>
        )}

        {/* Collector performance */}
        <ChartCard title="Collector Performance — UDOM">
          <div className="space-y-4">
            {collPerf.map((c,i) => (
              <div key={c.name||i} className="flex items-center gap-4">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-700 flex-shrink-0 ${['bg-brand-500','bg-blue-500','bg-purple-500','bg-rose-500'][i%4]}`}>
                  {(c.name||'?').charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-600 text-slate-900 dark:text-white">{c.name}</span>
                    <span className="text-slate-400">{c.tripsCompleted} trips · {c.onTimeRate}% on-time</span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-brand-500 transition-all duration-700" style={{ width:`${c.onTimeRate||85}%` }} />
                  </div>
                </div>
                <div className="text-xs font-700 text-amber-500 flex-shrink-0">★ {Number(c.rating||5).toFixed(1)}</div>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Lock events table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <Lock size={16} className="text-slate-500" />
          <h2 className="font-700 text-slate-900 dark:text-white">Bin Lock Events</h2>
        </div>
        <div className="divide-y divide-slate-50 dark:divide-slate-800">
          {bins.filter(b=>b.isLocked).length > 0 ? (
            bins.filter(b=>b.isLocked).map(bin => (
              <div key={bin.id||bin.binId} className="px-5 py-3.5 flex items-center gap-4">
                <span className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-600 text-slate-900 dark:text-white">{bin.name} — {bin.location}</p>
                  <p className="text-xs text-slate-400">Reason: {bin.lockReason || 'Locked by admin'}</p>
                </div>
                <span className="text-xs text-red-500 font-600 bg-red-50 dark:bg-red-900/20 px-2 py-0.5 rounded-lg">LOCKED</span>
              </div>
            ))
          ) : (
            <div className="px-5 py-8 text-center text-slate-400 text-sm">No locked bins</div>
          )}
        </div>
      </div>

      <p className="text-center text-xs text-slate-300 dark:text-slate-600 pb-2">
        An Intelligent IoT-based Smart-bin System · University of Dodoma (UDOM) · Group 009
      </p>
    </div>
  )
}
