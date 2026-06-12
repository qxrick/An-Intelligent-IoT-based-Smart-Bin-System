const r=require('express').Router(), ctrl=require('../controllers/maintenanceController'), { protect, authorize }=require('../middlewares/auth')
r.use(protect)
r.get('/',ctrl.getLogs)
r.post('/',ctrl.createLog)
r.get('/stats',ctrl.getStats)
r.put('/:id',ctrl.updateLog)
r.delete('/:id',authorize('admin'),ctrl.deleteLog)
module.exports=r
