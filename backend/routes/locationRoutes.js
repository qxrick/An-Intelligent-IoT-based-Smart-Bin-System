const express    = require('express')
const router     = express.Router()
const ctrl       = require('../controllers/locationController')
const { protect } = require('../middlewares/auth')

router.get('/validate',      protect, ctrl.validatePoint)
router.get('/',              protect, ctrl.getAll)
router.get('/:id',           protect, ctrl.getOne)
router.post('/',             protect, ctrl.create)
router.put('/:id',           protect, ctrl.update)
router.delete('/:id',        protect, ctrl.remove)
router.patch('/:id/assign-bin',   protect, ctrl.assignBin)
router.patch('/:id/unassign-bin', protect, ctrl.unassignBin)

module.exports = router
