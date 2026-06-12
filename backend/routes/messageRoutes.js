const r=require('express').Router(), ctrl=require('../controllers/messageController'), { protect }=require('../middlewares/auth')
r.use(protect)
r.get('/',ctrl.getMessages)
r.post('/',ctrl.sendMessage)
r.get('/unread-count',ctrl.unreadCount)
r.patch('/:id/read',ctrl.markRead)
r.delete('/:id',ctrl.deleteMessage)
module.exports=r
