export const formatCurrency = (amount) => {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
};

export const formatNumber = (value) => {
  return new Intl.NumberFormat('en-US').format(Number(value || 0));
};

export const formatDate = (value) => {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const formatDateTime = (value) => {
  if (!value) return '-';
  return new Date(value).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const getStatusBadgeClass = (status) => {
  const s = String(status || '').toLowerCase();
  if (
    ['active', 'in stock', 'healthy', 'received', 'delivered', 'completed', 'approved', 'high'].includes(s)
  ) {
    return 'badge badge-success';
  }
  if (['low stock', 'pending', 'partially received', 'processing', 'medium', 'maintenance', 'on hold', 'warning'].includes(s)) {
    return 'badge badge-warning';
  }
  if (['out of stock', 'cancelled', 'discontinued', 'critical', 'inactive'].includes(s)) {
    return 'badge badge-danger';
  }
  if (['ordered', 'shipped', 'in transit', 'confirmed'].includes(s)) {
    return 'badge badge-info';
  }
  return 'badge badge-neutral';
};
