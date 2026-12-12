import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Eye, Pencil, Trash2, CheckCircle2, PackageCheck, XCircle, Send } from 'lucide-react';
import { purchaseOrderService, supplierService, warehouseService, productService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';
import { formatCurrency, formatDate } from '../utils/formatters';

const PurchaseOrdersPage = () => {
  const { hasRole } = useAuth();
  const toast = useToast();
  const canManage = hasRole('Admin', 'Manager');

  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingPO, setEditingPO] = useState(null);
  const [poForm, setPoForm] = useState({
    supplier: '',
    warehouse: '',
    expectedDeliveryDate: '',
    shippingCost: 0,
    taxAmount: 0,
    notes: '',
    items: [{ product: '', quantityOrdered: 10, unitCost: 0 }],
  });
  const [saving, setSaving] = useState(false);

  const [detailPO, setDetailPO] = useState(null);
  const [receivePO, setReceivePO] = useState(null);
  const [receiveQtyMap, setReceiveQtyMap] = useState({});
  const [receiveNotes, setReceiveNotes] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await purchaseOrderService.getAll({ search, status: statusFilter, page, limit: 12 });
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
    Promise.all([
      supplierService.getAll({ limit: 100 }),
      warehouseService.getAll(),
      productService.getAll({ limit: 100 }),
    ])
      .then(([s, w, p]) => {
        setSuppliers(s.data || []);
        setWarehouses(w.data || []);
        setProducts(p.data || []);
      })
      .catch(() => {});
  }, []);

  const openCreateModal = () => {
    setEditingPO(null);
    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 7);
    const firstProd = products[0];
    setPoForm({
      supplier: suppliers[0]?._id || '',
      warehouse: warehouses[0]?._id || '',
      expectedDeliveryDate: defaultDate.toISOString().slice(0, 10),
      shippingCost: 0,
      taxAmount: 0,
      notes: '',
      items: firstProd
        ? [{ product: firstProd._id, quantityOrdered: 20, unitCost: firstProd.costPrice || firstProd.unitPrice }]
        : [{ product: '', quantityOrdered: 10, unitCost: 0 }],
    });
    setFormModalOpen(true);
  };

  const openEditModal = (po) => {
    setEditingPO(po);
    setPoForm({
      supplier: po.supplier?._id || po.supplier,
      warehouse: po.warehouse?._id || po.warehouse,
      expectedDeliveryDate: new Date(po.expectedDeliveryDate).toISOString().slice(0, 10),
      shippingCost: po.shippingCost || 0,
      taxAmount: po.taxAmount || 0,
      notes: po.notes || '',
      items: po.items.map((i) => ({
        product: i.product?._id || i.product,
        quantityOrdered: i.quantityOrdered,
        unitCost: i.unitCost,
      })),
    });
    setFormModalOpen(true);
  };

  const handleProductSelect = (index, productId) => {
    const prod = products.find((p) => p._id === productId);
    const nextItems = [...poForm.items];
    nextItems[index] = {
      ...nextItems[index],
      product: productId,
      unitCost: prod ? prod.costPrice || prod.unitPrice : 0,
    };
    setPoForm({ ...poForm, items: nextItems });
  };

  const handleSavePO = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...poForm,
        shippingCost: Number(poForm.shippingCost || 0),
        taxAmount: Number(poForm.taxAmount || 0),
        items: poForm.items.map((i) => ({
          product: i.product,
          quantityOrdered: Number(i.quantityOrdered),
          unitCost: Number(i.unitCost),
        })),
      };
      if (editingPO) {
        await purchaseOrderService.update(editingPO._id, payload);
        toast.success('Purchase order updated');
      } else {
        await purchaseOrderService.create(payload);
        toast.success('Purchase order created');
      }
      setFormModalOpen(false);
      loadOrders();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (poId, status) => {
    try {
      await purchaseOrderService.updateStatus(poId, { status });
      toast.success(`PO marked as ${status}`);
      loadOrders();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const openReceiveModal = (po) => {
    setReceivePO(po);
    const map = {};
    po.items.forEach((i) => {
      const remaining = Math.max(0, i.quantityOrdered - (i.quantityReceived || 0));
      map[i.product?._id || i.product] = remaining;
    });
    setReceiveQtyMap(map);
    setReceiveNotes('');
  };

  const handleReceiveSubmit = async (e) => {
    e.preventDefault();
    if (!receivePO) return;
    setSaving(true);
    try {
      const receivedItems = Object.entries(receiveQtyMap)
        .filter(([, qty]) => Number(qty) > 0)
        .map(([product, quantity]) => ({ product, quantity: Number(quantity) }));

      await purchaseOrderService.receive(receivePO._id, {
        receivedItems,
        notes: receiveNotes,
      });
      toast.success('Stock receipt recorded and inventory updated');
      setReceivePO(null);
      loadOrders();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      await purchaseOrderService.remove(confirmDelete._id);
      toast.success('Purchase order deleted');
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
      key: 'poNumber',
      label: 'PO Number',
      render: (r) => (
        <div>
          <strong>{r.poNumber}</strong>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Ordered: {formatDate(r.orderDate)}</div>
        </div>
      ),
    },
    {
      key: 'supplier',
      label: 'Supplier',
      render: (r) => r.supplier?.name || '-',
    },
    {
      key: 'warehouse',
      label: 'Destination',
      render: (r) => r.warehouse?.name || '-',
    },
    {
      key: 'expectedDeliveryDate',
      label: 'Expected Delivery',
      render: (r) => formatDate(r.expectedDeliveryDate),
    },
    {
      key: 'totalAmount',
      label: 'Total Amount',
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
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetailPO(r)}>
            <Eye size={14} />
            View
          </button>
          {canManage && r.status === 'Pending' && (
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={() => handleStatusChange(r._id, 'Approved')}
            >
              <CheckCircle2 size={14} />
              Approve
            </button>
          )}
          {canManage && r.status === 'Approved' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => handleStatusChange(r._id, 'Ordered')}
            >
              <Send size={14} />
              Mark Ordered
            </button>
          )}
          {['Approved', 'Ordered', 'Partially Received'].includes(r.status) && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => openReceiveModal(r)}>
              <PackageCheck size={14} />
              Receive
            </button>
          )}
          {canManage && ['Pending', 'Approved'].includes(r.status) && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditModal(r)}>
              <Pencil size={14} />
              Edit
            </button>
          )}
          {canManage && !['Received', 'Cancelled'].includes(r.status) && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleStatusChange(r._id, 'Cancelled')}
            >
              <XCircle size={14} />
              Cancel
            </button>
          )}
          {canManage && ['Pending', 'Cancelled'].includes(r.status) && (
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
          <h1>Purchase Order Management</h1>
          <p>Create, approve, track, and receive supplier purchase orders into warehouse inventory.</p>
        </div>
        {canManage && (
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={16} />
            New Purchase Order
          </button>
        )}
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="filter-group">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                className="form-control"
                placeholder="Search by PO number..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <select
              className="form-control"
              style={{ width: 200 }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Ordered">Ordered</option>
              <option value="Partially Received">Partially Received</option>
              <option value="Received">Received</option>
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

      {/* Create/Edit PO Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingPO ? `Edit PO ${editingPO.poNumber}` : 'Create Purchase Order'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="po-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingPO ? 'Save Changes' : 'Submit Purchase Order'}
            </button>
          </>
        }
      >
        <form id="po-form" onSubmit={handleSavePO} className="form-grid">
          <div className="form-group">
            <label className="form-label">Supplier *</label>
            <select
              className="form-control"
              value={poForm.supplier}
              onChange={(e) => setPoForm({ ...poForm, supplier: e.target.value })}
              required
            >
              <option value="">Select Supplier</option>
              {suppliers.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Destination Warehouse *</label>
            <select
              className="form-control"
              value={poForm.warehouse}
              onChange={(e) => setPoForm({ ...poForm, warehouse: e.target.value })}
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
            <label className="form-label">Expected Delivery Date *</label>
            <input
              type="date"
              className="form-control"
              value={poForm.expectedDeliveryDate}
              onChange={(e) => setPoForm({ ...poForm, expectedDeliveryDate: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Shipping Cost ($)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              className="form-control"
              value={poForm.shippingCost}
              onChange={(e) => setPoForm({ ...poForm, shippingCost: e.target.value })}
            />
          </div>

          <div className="form-group full">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="form-label">Line Items *</label>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setPoForm({
                    ...poForm,
                    items: [...poForm.items, { product: products[0]?._id || '', quantityOrdered: 10, unitCost: 0 }],
                  })
                }
              >
                <Plus size={14} /> Add Line
              </button>
            </div>
            {poForm.items.map((item, idx) => (
              <div
                key={idx}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '2fr 1fr 1fr auto',
                  gap: 8,
                  marginBottom: 8,
                  alignItems: 'center',
                }}
              >
                <select
                  className="form-control"
                  value={item.product}
                  onChange={(e) => handleProductSelect(idx, e.target.value)}
                  required
                >
                  <option value="">Select Product</option>
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  className="form-control"
                  placeholder="Qty"
                  value={item.quantityOrdered}
                  onChange={(e) => {
                    const next = [...poForm.items];
                    next[idx].quantityOrdered = e.target.value;
                    setPoForm({ ...poForm, items: next });
                  }}
                  required
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-control"
                  placeholder="Unit Cost"
                  value={item.unitCost}
                  onChange={(e) => {
                    const next = [...poForm.items];
                    next[idx].unitCost = e.target.value;
                    setPoForm({ ...poForm, items: next });
                  }}
                  required
                />
                {poForm.items.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() =>
                      setPoForm({ ...poForm, items: poForm.items.filter((_, i) => i !== idx) })
                    }
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="form-group full">
            <label className="form-label">Notes</label>
            <textarea
              rows={2}
              className="form-control"
              value={poForm.notes}
              onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      {/* Receive Quantities Modal */}
      <Modal
        isOpen={Boolean(receivePO)}
        onClose={() => setReceivePO(null)}
        title={receivePO ? `Record Stock Receipt — ${receivePO.poNumber}` : 'Receive PO'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setReceivePO(null)}>
              Cancel
            </button>
            <button type="submit" form="receive-po-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Recording...' : 'Confirm Receipt & Update Stock'}
            </button>
          </>
        }
      >
        {receivePO && (
          <form id="receive-po-form" onSubmit={handleReceiveSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Receiving into <strong>{receivePO.warehouse?.name}</strong> from{' '}
              <strong>{receivePO.supplier?.name}</strong>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Ordered</th>
                    <th>Already Received</th>
                    <th>Receive Now</th>
                  </tr>
                </thead>
                <tbody>
                  {receivePO.items.map((item) => {
                    const pid = item.product?._id || item.product;
                    const remaining = Math.max(0, item.quantityOrdered - (item.quantityReceived || 0));
                    return (
                      <tr key={pid}>
                        <td>{item.product?.name}</td>
                        <td>{item.quantityOrdered}</td>
                        <td>{item.quantityReceived || 0}</td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            max={remaining}
                            className="form-control"
                            style={{ width: 95 }}
                            value={receiveQtyMap[pid] ?? 0}
                            onChange={(e) =>
                              setReceiveQtyMap({ ...receiveQtyMap, [pid]: e.target.value })
                            }
                            disabled={remaining === 0}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="form-group">
              <label className="form-label">Receiving Notes</label>
              <input
                type="text"
                className="form-control"
                placeholder="Condition check, packing slip reference..."
                value={receiveNotes}
                onChange={(e) => setReceiveNotes(e.target.value)}
              />
            </div>
          </form>
        )}
      </Modal>

      {/* Detail Modal */}
      <Modal
        isOpen={Boolean(detailPO)}
        onClose={() => setDetailPO(null)}
        title={detailPO ? `Purchase Order ${detailPO.poNumber}` : 'PO Details'}
        size="lg"
      >
        {detailPO && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong>Supplier:</strong> {detailPO.supplier?.name} &middot;{' '}
                <strong>Warehouse:</strong> {detailPO.warehouse?.name}
              </div>
              <StatusBadge status={detailPO.status} />
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Ordered</th>
                    <th>Received</th>
                    <th>Unit Cost</th>
                    <th>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {detailPO.items.map((i, idx) => (
                    <tr key={idx}>
                      <td>{i.product?.name} ({i.product?.sku})</td>
                      <td>{i.quantityOrdered}</td>
                      <td>{i.quantityReceived || 0}</td>
                      <td>{formatCurrency(i.unitCost)}</td>
                      <td>{formatCurrency(i.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ textAlign: 'right', fontSize: 14 }}>
              Subtotal: {formatCurrency(detailPO.subtotal)} &middot; Shipping:{' '}
              {formatCurrency(detailPO.shippingCost)} &middot;{' '}
              <strong>Total: {formatCurrency(detailPO.totalAmount)}</strong>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Purchase Order"
        message={`Delete purchase order ${confirmDelete?.poNumber}?`}
      />
    </div>
  );
};

export default PurchaseOrdersPage;
