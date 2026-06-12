const errorHandler = (err, req, res, next) => {
  let msg = err.message
  if (err.name === 'CastError')       { msg = `Resource not found: ${err.value}`; return res.status(404).json({ success:false, message: msg }) }
  if (err.code === 11000)             { msg = `${Object.keys(err.keyValue)[0]} already exists`; return res.status(400).json({ success:false, message: msg }) }
  if (err.name === 'ValidationError') { msg = Object.values(err.errors).map(e=>e.message).join(', '); return res.status(400).json({ success:false, message: msg }) }
  if (err.name === 'JsonWebTokenError')  return res.status(401).json({ success:false, message:'Invalid token' })
  if (err.name === 'TokenExpiredError')  return res.status(401).json({ success:false, message:'Token expired' })
  console.error('Server Error:', err)
  res.status(err.statusCode || 500).json({ success:false, message: msg || 'Internal Server Error', ...(process.env.NODE_ENV==='development' && { stack: err.stack }) })
}
module.exports = errorHandler
