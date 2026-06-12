const r=require('express').Router(), ctrl=require('../controllers/userController'), { protect, authorize }=require('../middlewares/auth')
r.use(protect)
r.get('/',authorize('admin'),ctrl.getAllUsers)
r.get('/:id',ctrl.getUser)
r.put('/:id',ctrl.updateUser)
r.delete('/:id',authorize('admin'),ctrl.deleteUser)
r.patch('/:id/status',authorize('admin'),ctrl.updateStatus)
module.exports=r
