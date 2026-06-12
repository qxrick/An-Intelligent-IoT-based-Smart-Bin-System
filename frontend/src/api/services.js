import api from './axios'

export const authAPI = {
  login:          (data)  => api.post('/auth/login', data),
  register:       (data)  => api.post('/auth/register', data),
  getMe:          ()      => api.get('/auth/me'),
  logout:         ()      => api.post('/auth/logout'),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  changePassword: (data)  => api.put('/auth/change-password', data),
}

export const binAPI = {
  getAll:          (params)          => api.get('/bins', { params }),
  getMap:          ()                => api.get('/bins/map'),
  getOne:          (id)              => api.get(`/bins/${id}`),
  create:          (data)            => api.post('/bins', data),
  update:          (id, data)        => api.put(`/bins/${id}`, data),
  delete:          (id)              => api.delete(`/bins/${id}`),
  getHistory:      (id, params)      => api.get(`/bins/${id}/history`, { params }),
  assignCollector: (id, collectorId) => api.patch(`/bins/${id}/assign-collector`, { collectorId }),
  lock:            (id, reason)      => api.post(`/bins/${id}/lock`, { reason }),
  unlock:          (id)              => api.post(`/bins/${id}/unlock`),
}

export const iotAPI = {
  getStatus: ()     => api.get('/iot/status'),
  pushData:  (data) => api.post('/iot/bin-data', data),
}

export const mqttAPI = {
  getStatus:      ()                      => api.get('/mqtt/status'),
  getMqttBins:    ()                      => api.get('/mqtt/bins'),
  openLid:        (binId)                 => api.post(`/mqtt/cmd/${binId}/open-lid`),
  closeLid:       (binId)                 => api.post(`/mqtt/cmd/${binId}/close-lid`),
  lockBin:        (binId)                 => api.post(`/mqtt/cmd/${binId}/lock`),
  unlockBin:      (binId)                 => api.post(`/mqtt/cmd/${binId}/unlock`),
  rebootBin:      (binId)                 => api.post(`/mqtt/cmd/${binId}/reboot`),
  addLocation:    (binId, name, lat, lon) => api.post(`/mqtt/cmd/${binId}/location`, { action:'add', name, lat, lon }),
  removeLocation: (binId, name)           => api.post(`/mqtt/cmd/${binId}/location`, { action:'remove', name }),
  listLocations:  (binId)                 => api.get(`/mqtt/cmd/${binId}/locations`),
  updateConfig:   (binId, params)         => api.post(`/mqtt/cmd/${binId}/config`, params),
  sendCustomCmd:  (binId, action, params) => api.post(`/mqtt/cmd/${binId}/custom`, { action, ...params }),
}

export const collectorAPI = {
  getAll:     (params)       => api.get('/collectors', { params }),
  getOne:     (id)           => api.get(`/collectors/${id}`),
  create:     (data)         => api.post('/collectors', data),
  update:     (id, data)     => api.put(`/collectors/${id}`, data),
  delete:     (id)           => api.delete(`/collectors/${id}`),
  assignBins: (id, binIds)   => api.patch(`/collectors/${id}/assign-bins`, { binIds }),
  setStatus:  (id, data)     => api.patch(`/collectors/${id}/status`, data),
}

export const messageAPI = {
  getAll:      (params) => api.get('/messages', { params }),
  send:        (data)   => api.post('/messages', data),
  markRead:    (id)     => api.patch(`/messages/${id}/read`),
  delete:      (id)     => api.delete(`/messages/${id}`),
  unreadCount: ()       => api.get('/messages/unread-count'),
}

export const notifAPI = {
  getAll:      (params) => api.get('/notifications', { params }),
  unreadCount: ()       => api.get('/notifications/unread-count'),
  markRead:    (id)     => api.patch(`/notifications/${id}/read`),
  markAllRead: ()       => api.patch('/notifications/mark-all-read'),
  resolve:     (id)     => api.patch(`/notifications/${id}/resolve`),
  delete:      (id)     => api.delete(`/notifications/${id}`),
}

export const maintenanceAPI = {
  getAll:   (params)   => api.get('/maintenance', { params }),
  create:   (data)     => api.post('/maintenance', data),
  update:   (id, data) => api.put(`/maintenance/${id}`, data),
  delete:   (id)       => api.delete(`/maintenance/${id}`),
  getStats: ()         => api.get('/maintenance/stats'),
}

export const analyticsAPI = {
  getOverview:      () => api.get('/analytics/overview'),
  getFillTrends:    () => api.get('/analytics/fill-trends'),
  getCollectorPerf: () => api.get('/analytics/collector-performance'),
  getWeeklyReport:  () => api.get('/analytics/weekly-report'),
  getMonthlyReport: (p) => api.get('/analytics/monthly-report', { params:p }),
}

export const userAPI = {
  getAll:    ()           => api.get('/users'),
  getOne:    (id)         => api.get(`/users/${id}`),
  update:    (id, data)   => api.put(`/users/${id}`, data),
  delete:    (id)         => api.delete(`/users/${id}`),
  setStatus: (id, status) => api.patch(`/users/${id}/status`, { status }),
}

export const smsAPI = {
  getGateway:    ()                           => api.get('/sms/gateway'),
  updateGateway: (data)                       => api.put('/sms/gateway', data),
  test:          (phoneNumber)                => api.post('/sms/test', { phoneNumber }),
  send:          (data)                       => api.post('/sms/send', data),
  sendQuick:     (data)                       => api.post('/sms/quick', data),
  getHistory:    (params)                     => api.get('/sms/history', { params }),
  getStats:      ()                           => api.get('/sms/stats'),
}

export const locationAPI = {
  getAll:      ()            => api.get('/locations'),
  getOne:      (id)          => api.get(`/locations/${id}`),
  create:      (data)        => api.post('/locations', data),
  update:      (id, data)    => api.put(`/locations/${id}`, data),
  remove:      (id)          => api.delete(`/locations/${id}`),
  assignBin:   (id, binId)   => api.patch(`/locations/${id}/assign-bin`,   { binId }),
  unassignBin: (id, binId)   => api.patch(`/locations/${id}/unassign-bin`, { binId }),
  validate:    (lat, lon)    => api.get('/locations/validate', { params: { lat, lon } }),
}
