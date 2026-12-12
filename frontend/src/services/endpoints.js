import api from './api';

export const authService = {
  login: (data) => api.post('/auth/login', data).then((r) => r.data),
  register: (data) => api.post('/auth/register', data).then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  getMe: () => api.get('/auth/me').then((r) => r.data),
  updateProfile: (data) => api.put('/auth/profile', data).then((r) => r.data),
  changePassword: (data) => api.put('/auth/change-password', data).then((r) => r.data),
};

export const dashboardService = {
  getSummary: () => api.get('/dashboard').then((r) => r.data),
};

export const productService = {
  getAll: (params) => api.get('/products', { params }).then((r) => r.data),
  getById: (id) => api.get(`/products/${id}`).then((r) => r.data),
  create: (data) => api.post('/products', data).then((r) => r.data),
  update: (id, data) => api.put(`/products/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/products/${id}`).then((r) => r.data),
};

export const inventoryService = {
  getAll: (params) => api.get('/inventory', { params }).then((r) => r.data),
  adjust: (data) => api.post('/inventory/adjust', data).then((r) => r.data),
  getMovements: (params) => api.get('/inventory/movements', { params }).then((r) => r.data),
};

export const supplierService = {
  getAll: (params) => api.get('/suppliers', { params }).then((r) => r.data),
  getById: (id) => api.get(`/suppliers/${id}`).then((r) => r.data),
  create: (data) => api.post('/suppliers', data).then((r) => r.data),
  update: (id, data) => api.put(`/suppliers/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/suppliers/${id}`).then((r) => r.data),
};

export const warehouseService = {
  getAll: (params) => api.get('/warehouses', { params }).then((r) => r.data),
  getById: (id) => api.get(`/warehouses/${id}`).then((r) => r.data),
  create: (data) => api.post('/warehouses', data).then((r) => r.data),
  update: (id, data) => api.put(`/warehouses/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/warehouses/${id}`).then((r) => r.data),
  transfer: (data) => api.post('/warehouses/transfer', data).then((r) => r.data),
  getTransfers: (params) => api.get('/warehouses/transfers/history', { params }).then((r) => r.data),
};

export const purchaseOrderService = {
  getAll: (params) => api.get('/purchase-orders', { params }).then((r) => r.data),
  getById: (id) => api.get(`/purchase-orders/${id}`).then((r) => r.data),
  create: (data) => api.post('/purchase-orders', data).then((r) => r.data),
  update: (id, data) => api.put(`/purchase-orders/${id}`, data).then((r) => r.data),
  updateStatus: (id, data) => api.patch(`/purchase-orders/${id}/status`, data).then((r) => r.data),
  receive: (id, data) => api.post(`/purchase-orders/${id}/receive`, data).then((r) => r.data),
  remove: (id) => api.delete(`/purchase-orders/${id}`).then((r) => r.data),
};

export const salesOrderService = {
  getAll: (params) => api.get('/sales-orders', { params }).then((r) => r.data),
  getById: (id) => api.get(`/sales-orders/${id}`).then((r) => r.data),
  create: (data) => api.post('/sales-orders', data).then((r) => r.data),
  update: (id, data) => api.put(`/sales-orders/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/sales-orders/${id}`).then((r) => r.data),
};

export const forecastService = {
  getAll: (params) => api.get('/forecasts', { params }).then((r) => r.data),
  getByProduct: (productId) => api.get(`/forecasts/product/${productId}`).then((r) => r.data),
  recalculate: (data) => api.post('/forecasts/recalculate', data).then((r) => r.data),
};

export const intelligenceService = {
  getRisks: (params) => api.get('/intelligence/risks', { params }).then((r) => r.data),
  getRecommendations: () => api.get('/intelligence/reorder-recommendations').then((r) => r.data),
  createPOFromRecommendation: (data) =>
    api.post('/intelligence/reorder-recommendations/create-po', data).then((r) => r.data),
};

export const reportService = {
  getReport: (params) => api.get('/reports', { params }).then((r) => r.data),
  exportCsv: (params) =>
    api
      .get('/reports', { params: { ...params, format: 'csv' }, responseType: 'blob' })
      .then((r) => r.data),
};

export const notificationService = {
  getAll: (params) => api.get('/notifications', { params }).then((r) => r.data),
  markAsRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.patch('/notifications/read-all').then((r) => r.data),
  remove: (id) => api.delete(`/notifications/${id}`).then((r) => r.data),
};

export const userService = {
  getAll: (params) => api.get('/users', { params }).then((r) => r.data),
  create: (data) => api.post('/users', data).then((r) => r.data),
  update: (id, data) => api.put(`/users/${id}`, data).then((r) => r.data),
  toggleStatus: (id) => api.patch(`/users/${id}/toggle-status`).then((r) => r.data),
  remove: (id) => api.delete(`/users/${id}`).then((r) => r.data),
};
