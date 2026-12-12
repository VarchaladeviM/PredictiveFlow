import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Eye, Trash2, XCircle, Truck } from 'lucide-react';
import { salesOrderService, warehouseService, productService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';
import { formatCurrency, formatDate } from '../utils/formatters';

const SalesOrdersPage = () => {
  const { hasRole } = useAuth();
  const toast = useToast();
  const canDelete = hasRole('Admin', 'Manager');

  const [orders, setOrders] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    shippingAddress: '',
    warehouse: '',
    status: 'Confirmed',
    notes: '',
    items: [{ product: '', quantity: 1, unitPrice: 0 }],
  });
  const [saving, setSaving] = useState(false);

  const [detailOrder, setDetailOrder] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await salesOrderService.getAll({ search, status: statusFilter, page, limit: 12 });
      setOrders(res.data || []);
      setMeta(res.meta || { total: 0, totalPages: 1 });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    Promise.all([warehouseService.getAll(), productService.getAll({ limit: 100 })])
      .then(([w, p]) => {
        setWarehouses(w.data || []);
        setProducts(p.data || []);
      })
      .catch(() => {});
  }, []);

  const openCreateModal = () => {
    const firstProd = products[0];
    setForm({
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      shippingAddress: '',
      warehouse: warehouses[0]?._id || '',
      status: 'Confirmed',
      notes: '',
      items: firstProd
        ? [{ product: firstProd._id, quantity: 2, unitPrice: firstProd.unitPrice }]
        : [{ product: '', quantity: 1, unitPrice: 0 }],
    });
    setCreateOpen(true);
  };

  const handleProductPick = (idx, productId) => {
    const prod = products.find((p) => p._id === productId);
    const next = [...form.items];
    next[idx] = {
      ...next[idx],
      product: productId,
      unitPrice: prod ? prod.unitPrice : 0,
    };
    setForm({ ...form, items: next });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await salesOrderService.create({
        ...form,
        items: form.items.map((i) => ({
          product: i.product,
          quantity: Number(i.quantity),
          unitPrice: Number(i.unitPrice),
        })),
      });
      toast.success('Sales order created and stock validated');
      setCreateOpen(false);
      loadOrders();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusUpdate = async (orderId, nextStatus) => {
    try {
      await salesOrderService.update(orderId, { status: nextStatus });
      toast.success(`Sales order marked as ${nextStatus}`);
      loadOrders();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      await salesOrderService.remove(confirmDelete._id);
      toast.success('Sales order deleted');
      setConfirmDelete(null);
      loadOrders();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'orderNumber',
      label: 'Order #',
      render: (r) => (
        <div>
          <strong>{r.orderNumber}</strong>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDate(r.orderDate)}</div>
        </div>
      ),
    },
    {
      key: 'customerName',
      label: 'Customer',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 500 }}>{r.customerName}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.customerEmail || '-'}</div>
        </div>
      ),
    },
    {
      key: 'warehouse',
      label: 'Fulfillment Hub',
      render: (r) => r.warehouse?.name || '-',
    },
    {
      key: 'items',
      label: 'Units',
      render: (r) => r.items.reduce((s, i) => s + i.quantity, 0),
    },
    {
      key: 'totalAmount',
      label: 'Total',
      render: (r) => <strong>{formatCurrency(r.totalAmount)}</strong>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="table-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetailOrder(r)}>
            <Eye size={14} />
            View
          </button>
          {r.status === 'Draft' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => handleStatusUpdate(r._id, 'Confirmed')}
            >
              Confirm
            </button>
          )}
          {r.status === 'Confirmed' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => handleStatusUpdate(r._id, 'Shipped')}
            >
              <Truck size={14} />
              Ship
            </button>
          )}
          {r.status === 'Shipped' && (
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={() => handleStatusUpdate(r._id, 'Delivered')}
            >
              Deliver
            </button>
          )}
          {!['Delivered', 'Cancelled'].includes(r.status) && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleStatusUpdate(r._id, 'Cancelled')}
            >
              <XCircle size={14} />
              Cancel
            </button>
          )}
          {canDelete && ['Draft', 'Cancelled'].includes(r.status) && (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(r)}>
              <Trash2 size={14} />
              Delete
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Sales &amp; Order Management</h1>
          <p>Fulfill customer orders with automatic warehouse stock validation and demand feed updates.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          <Plus size={16} />
          Create Sales Order
        </button>
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="filter-group">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                className="form-control"
                placeholder="Search order #, customer name, or email..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <select
              className="form-control"
              style={{ width: 180 }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Processing">Processing</option>
              <option value="Shipped">Shipped</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={orders}
          loading={loading}
          pagination={{ page, totalPages: meta.totalPages, total: meta.total, onPageChange: setPage }}
        />
      </div>

      {/* Create Sales Order Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Sales Order"
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="sales-order-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Processing...' : 'Place Sales Order'}
            </button>
          </>
        }
      >
        <form id="sales-order-form" onSubmit={handleCreate} className="form-grid">
          <div className="form-group">
            <label className="form-label">Customer Name *</label>
            <input
              type="text"
              className="form-control"
              value={form.customerName}
              onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Customer Email</label>
            <input
              type="email"
              className="form-control"
              value={form.customerEmail}
              onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Fulfillment Warehouse *</label>
            <select
              className="form-control"
              value={form.warehouse}
              onChange={(e) => setForm({ ...form, warehouse: e.target.value })}
              required
            >
              <option value="">Select Warehouse</option>
              {warehouses.map((w) => (
                <option key={w._id} value={w._id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Initial Order Status</label>
            <select
              className="form-control"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="Confirmed">Confirmed (Deduct Stock Immediately)</option>
              <option value="Draft">Draft (Hold Without Deducting)</option>
            </select>
          </div>

          <div className="form-group full">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="form-label">Order Line Items *</label>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setForm({
                    ...form,
                    items: [...form.items, { product: products[0]?._id || '', quantity: 1, unitPrice: products[0]?.unitPrice || 0 }],
                  })
                }
              >
                <Plus size={14} /> Add Line
              </button>
            </div>
            {form.items.map((item, idx) => (
              <div
                key={idx}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '2fr 1fr 1fr auto',
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <select
                  className="form-control"
                  value={item.product}
                  onChange={(e) => handleProductPick(idx, e.target.value)}
                  required
                >
                  <option value="">Select Product</option>
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.sku}) - Stock: {p.totalStock}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  className="form-control"
                  value={item.quantity}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].quantity = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  required
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-control"
                  value={item.unitPrice}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].unitPrice = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  required
                />
                {form.items.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="form-group full">
            <label className="form-label">Shipping Address / Notes</label>
            <input
              type="text"
              className="form-control"
              value={form.shippingAddress}
              onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      {/* Order Detail Modal */}
      <Modal
        isOpen={Boolean(detailOrder)}
        onClose={() => setDetailOrder(null)}
        title={detailOrder ? `Sales Order ${detailOrder.orderNumber}` : 'Order Details'}
        size="lg"
      >
        {detailOrder && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong>Customer:</strong> {detailOrder.customerName} &middot;{' '}
                <strong>Warehouse:</strong> {detailOrder.warehouse?.name}
              </div>
              <StatusBadge status={detailOrder.status} />
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {detailOrder.items.map((item, idx) => (
                    <tr key={idx}>
                      <td>{item.product?.name} ({item.product?.sku})</td>
                      <td>{item.quantity}</td>
                      <td>{formatCurrency(item.unitPrice)}</td>
                      <td>{formatCurrency(item.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ textAlign: 'right' }}>
              Subtotal: {formatCurrency(detailOrder.subtotal)} &middot; Tax (8%):{' '}
              {formatCurrency(detailOrder.taxAmount)} &middot;{' '}
              <strong>Total: {formatCurrency(detailOrder.totalAmount)}</strong>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Sales Order"
        message={`Delete sales order ${confirmDelete?.orderNumber}?`}
      />
    </div>
  );
};

export default SalesOrdersPage;
