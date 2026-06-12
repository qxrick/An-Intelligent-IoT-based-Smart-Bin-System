const multer = require('multer'), path = require('path')
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename:    (req, file, cb) => cb(null, `${file.fieldname}-${Date.now()}${path.extname(file.originalname)}`),
})
module.exports = multer({ storage, limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5000000 }, fileFilter: (req, file, cb) => { if (/jpeg|jpg|png|gif|webp/.test(path.extname(file.originalname).toLowerCase())) cb(null, true); else cb(new Error('Images only')) } })
