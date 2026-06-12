exports.getBinStatus = (fill) => { if(fill<=40)return 'empty'; if(fill<=70)return 'half_full'; if(fill<=90)return 'nearly_full'; return 'full' }
exports.sendSMS = async (phone, message) => { console.log(`📱 SMS → ${phone}: ${message}`); return { success:true, simulated:true } }
exports.formatMac = (mac) => mac?.toLowerCase().replace(/[^a-f0-9]/g,'').slice(0,12) || null
