const r=require('express').Router(), ctrl=require('../controllers/analyticsController'), { protect }=require('../middlewares/auth')
r.use(protect)
r.get('/overview',ctrl.getOverview)
r.get('/fill-trends',ctrl.getFillTrends)
r.get('/collector-performance',ctrl.getCollectorPerformance)
r.get('/weekly-report',ctrl.getWeeklyReport)
r.get('/monthly-report',ctrl.getMonthlyReport)
module.exports=r
