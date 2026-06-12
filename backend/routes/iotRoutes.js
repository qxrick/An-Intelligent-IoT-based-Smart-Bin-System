// IoT HTTP endpoint — no JWT (ESP32 uses this as fallback when MQTT unavailable)
const r=require('express').Router(), ctrl=require('../controllers/iotController')
r.get('/status',ctrl.getIotStatus)
r.post('/bin-data',ctrl.receiveBinData)
r.post('/sensor-fault',ctrl.reportSensorFault)
module.exports=r
