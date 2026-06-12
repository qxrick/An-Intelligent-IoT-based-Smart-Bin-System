const r=require('express').Router(), { body }=require('express-validator'), ctrl=require('../controllers/authController'), { protect }=require('../middlewares/auth'), v=require('../middlewares/validate')
r.post('/register',[body('name').notEmpty(),body('email').isEmail(),body('phone').notEmpty(),body('password').isLength({min:6})],v,ctrl.register)
r.post('/login', [
  body('password').notEmpty().withMessage('Password is required'),
  body().custom((val, { req }) => {
    if (!req.body.username && !req.body.email) {
      throw new Error('Username or email is required')
    }
    return true
  })
], v, ctrl.login)
r.get('/me',protect,ctrl.getMe)
r.post('/logout',protect,ctrl.logout)
r.post('/forgot-password',[body('email').isEmail()],v,ctrl.forgotPassword)
r.put('/reset-password/:token',[body('password').isLength({min:6})],v,ctrl.resetPassword)
r.put('/change-password',protect,[body('currentPassword').notEmpty(),body('newPassword').isLength({min:6})],v,ctrl.changePassword)
module.exports=r
