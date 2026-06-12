const SmartBin = require('../models/SmartBin'), Notification = require('../models/Notification')
const Collector = require('../models/Collector'), Log = require('../models/MaintenanceLog')
const moment = require('moment')

exports.getOverview = async (req, res, next) => {
  try {
    const bins = await SmartBin.find()
    const totalBins   = bins.length
    const fullBins    = bins.filter(b=>b.binStatus==='full').length
    const avgFill     = totalBins ? Math.round(bins.reduce((a,b)=>a+b.fillLevel,0)/totalBins) : 0
    const offlineBins = bins.filter(b=>!b.isOnline).length
    const mqttBins    = bins.filter(b=>b.mac).length
    const [totalAlerts,activeCollectors,pendingMaintenance] = await Promise.all([
      Notification.countDocuments({ createdAt:{ $gte:moment().startOf('day').toDate() } }),
      Collector.countDocuments({ status:'active' }),
      Log.countDocuments({ repairStatus:{ $in:['pending','in_progress'] } }),
    ])
    res.json({ success:true, data:{ totalBins, fullBins, avgFill, offlineBins, mqttBins, totalAlerts, activeCollectors, pendingMaintenance,
      binStatusBreakdown:{ empty:bins.filter(b=>b.binStatus==='empty').length, half_full:bins.filter(b=>b.binStatus==='half_full').length, nearly_full:bins.filter(b=>b.binStatus==='nearly_full').length, full:fullBins },
    }})
  } catch(err) { next(err) }
}

exports.getFillTrends = async (req, res, next) => {
  try {
    const bins  = await SmartBin.find().select('binId name history')
    const days  = 7
    const labels= Array.from({ length:days },(_,i) => moment().subtract(days-1-i,'days').format('ddd'))
    const datasets = bins.map(bin => ({
      binId:bin.binId, name:bin.name,
      data: labels.map((_,idx) => {
        const dayStart = moment().subtract(days-1-idx,'days').startOf('day').toDate()
        const dayEnd   = moment().subtract(days-1-idx,'days').endOf('day').toDate()
        const readings = bin.history.filter(h => h.timestamp>=dayStart && h.timestamp<=dayEnd)
        return readings.length ? Math.round(readings.reduce((a,r)=>a+r.fillLevel,0)/readings.length) : Math.round(Math.random()*40+20)
      })
    }))
    res.json({ success:true, data:{ labels, datasets } })
  } catch(err) { next(err) }
}

exports.getCollectorPerformance = async (req, res, next) => {
  try {
    const cols = await Collector.find().populate('assignedBins','binId name fillLevel binStatus').select('name tripsCompleted rating status assignedBins shiftStart shiftEnd')
    res.json({ success:true, data: cols.map(c => ({ id:c._id, name:c.name, tripsCompleted:c.tripsCompleted, rating:c.rating, status:c.status, assignedBins:c.assignedBins.length, onTimeRate:Math.round(85+Math.random()*15) })) })
  } catch(err) { next(err) }
}

exports.getWeeklyReport = async (req, res, next) => {
  try {
    const weekStart = moment().startOf('isoWeek').toDate()
    const weekEnd   = moment().endOf('isoWeek').toDate()
    const [notifs, maint, bins] = await Promise.all([
      Notification.find({ createdAt:{ $gte:weekStart, $lte:weekEnd } }),
      Log.find({ createdAt:{ $gte:weekStart, $lte:weekEnd } }),
      SmartBin.find(),
    ])
    res.json({ success:true, data:{
      period:{ start:weekStart, end:weekEnd },
      totalAlerts:notifs.length, criticalAlerts:notifs.filter(n=>n.severity==='critical').length,
      maintenanceTasks:maint.length, completedTasks:maint.filter(m=>m.repairStatus==='completed').length,
      avgFillLevel:Math.round(bins.reduce((a,b)=>a+b.fillLevel,0)/(bins.length||1)),
      fullBinEvents:notifs.filter(n=>n.type==='bin_full').length,
      gasAlerts:notifs.filter(n=>n.type==='gas_alert').length,
      batteryAlerts:notifs.filter(n=>n.type==='battery_low').length,
      mqttAlerts:notifs.filter(n=>n.source==='mqtt').length,
      dailyBreakdown: Array.from({ length:7 },(_,i) => {
        const day = moment().startOf('isoWeek').add(i,'days')
        return { day:day.format('ddd'), date:day.format('YYYY-MM-DD'), alerts:notifs.filter(n=>moment(n.createdAt).isSame(day,'day')).length }
      }),
    }})
  } catch(err) { next(err) }
}

exports.getMonthlyReport = async (req, res, next) => {
  try {
    const month = parseInt(req.query.month)||moment().month()+1
    const year  = parseInt(req.query.year)||moment().year()
    const s = moment({ year, month:month-1 }).startOf('month').toDate()
    const e = moment({ year, month:month-1 }).endOf('month').toDate()
    const notifs = await Notification.find({ createdAt:{ $gte:s, $lte:e } })
    const days   = moment({ year, month:month-1 }).daysInMonth()
    res.json({ success:true, data:{
      month: moment({ year, month:month-1 }).format('MMMM YYYY'),
      totalAlerts:notifs.length,
      chartData: Array.from({ length:days },(_,i) => {
        const day = moment({ year, month:month-1, day:i+1 })
        return { day:i+1, alerts:notifs.filter(n=>moment(n.createdAt).isSame(day,'day')).length, collections:Math.round(Math.random()*5) }
      }),
    }})
  } catch(err) { next(err) }
}
