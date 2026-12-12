import { useCallback, useEffect, useState } from 'react';
import { Plus, ArrowLeftRight, Eye, Pencil, Trash2, MapPin } from 'lucide-react';
import { warehouseService, productService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/formatters';

const emptyWh = {
  name: '',
  code: '',
  location: { address: '', city: '', state: '', country: 'USA' },
  capacity: 10000,
  contactPhone: '',
  status: 'Active',
};

const WarehousesPage = () => {
  const { hasRole } = useAuth();
  const toast = useToast();
  const canManage = hasRole('Admin', 'Manager');

  const [warehouses, setWarehouses] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyWh);
  const [saving, setSaving] = useState(false);

  const [transferOpen, setTransferOpen] = useState(false);
  const [transferForm, setTransferForm] = useState({
    product: '',
    fromWarehouse: '',
    toWarehouse: '',
    quantity: 5,
    notes: '',
  });

  const [stockDetail, setStockDetail] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [wRes, tRes] = await Promise.all([
        warehouseService.getAll(),
        warehouseService.getTransfers({ limit: 15 }),
      ]);
      setWarehouses(wRes.data || []);
      setTransfers(tRes.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    productService
      .getAll({ limit: 100 })
      .then((res) => setProducts(res.data || []))
      .catch(() => {});
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyWh);
    setModalOpen(true);
  };

  const openEdit = (wh) => {
    setEditing(wh);
    setForm({
      name: wh.name,
      code: wh.code,
      location: {
        address: wh.location?.address || '',
        city: wh.location?.city || '',
        state: wh.location?.state || '',
        country: wh.location?.country || 'USA',
      },
      capacity: wh.capacity,
      contactPhone: wh.contactPhone || '',
      status: wh.status,
    });
    setModalOpen(true);
  };

  const openTransfer = () => {
    setTransferForm({
      product: products[0]?._id || '',
      fromWarehouse: warehouses[0]?._id || '',
      toWarehouse: warehouses[1]?._id || warehouses[0]?._id || '',
      quantity: 5,
      notes: '',
    });
    setTransferOpen(true);
  };

  const openWarehouseStock = async (id) => {
    try {
      const res = await warehouseService.getById(id);
      setStockDetail(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, capacity: Number(form.capacity) };
      if (editing) {
        await warehouseService.update(editing._id, payload);
        toast.success('Warehouse updated successfully');
      } else {
        await warehouseService.create(payload);
        toast.success('Warehouse created successfully');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await warehouseService.transfer({
        ...transferForm,
        quantity: Number(transferForm.quantity),
      });
      toast.success('Stock transferred between warehouses successfully');
      setTransferOpen(false);
      loadData();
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
      await warehouseService.remove(confirmDelete._id);
      toast.success('Warehouse deleted successfully');
      setConfirmDelete(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const transferColumns = [
    { key: 'transferNumber', label: 'Transfer #' },
    {
      key: 'product',
      label: 'Product',
      render: (r) => `${r.product?.name} (${r.product?.sku})`,
    },
    { key: 'fromWarehouse', label: 'From', render: (r) => r.fromWarehouse?.name },
    { key: 'toWarehouse', label: 'To', render: (r) => r.toWarehouse?.name },
    { key: 'quantity', label: 'Qty', render: (r) => <strong>{r.quantity}</strong> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'createdAt', label: 'Date', render: (r) => formatDateTime(r.createdAt) },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Warehouse &amp; Transfer Operations</h1>
          <p>Monitor facility capacity utilization, inspect hub inventory, and transfer stock between hubs.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={openTransfer}>
            <ArrowLeftRight size={16} />
            Transfer Stock
          </button>
          {canManage && (
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} />
              Add Warehouse
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <span>Loading warehouses...</span>
        </div>
      ) : (
        <div className="grid-2">
          {warehouses.map((wh) => (
            <div key={wh._id} className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">{wh.name}</h3>
                  <p className="card-subtitle">
                    <MapPin size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    {wh.code} &middot; {wh.location?.city}, {wh.location?.state || wh.location?.country}
                  </p>
                </div>
                <StatusBadge status={wh.status} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 14 }}>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Units Stored</div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{formatNumber(wh.totalUnits)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Stock Value</div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{formatCurrency(wh.totalValue)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Active SKUs</div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{wh.skuCount}</div>
                </div>
              </div>

              <div style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                  <span>Capacity Utilization</span>
                  <span>
                    {wh.utilizationPct}% ({formatNumber(wh.totalUnits)} / {formatNumber(wh.capacity)})
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${wh.utilizationPct}%` }} />
                </div>
              </div>

              <div className="table-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => openWarehouseStock(wh._id)}
                >
                  <Eye size={14} />
                  View Stock
                </button>
                {canManage && (
                  <>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(wh)}>
                      <Pencil size={14} />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setConfirmDelete(wh)}
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Inter-Warehouse Transfer History</h3>
            <p className="card-subtitle">Complete audit log of stock movements across facilities</p>
          </div>
        </div>
        <DataTable columns={transferColumns} data={transfers} loading={loading} />
      </div>

      {/* Add/Edit Warehouse Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Warehouse: ${editing.code}` : 'Add Warehouse'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="wh-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Warehouse'}
            </button>
          </>
        }
      >
        <form id="wh-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group">
            <label className="form-label">Warehouse Name *</label>
            <input
              type="text"
              className="form-control"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Code *</label>
            <input
              type="text"
              className="form-control"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">City *</label>
            <input
              type="text"
              className="form-control"
              value={form.location.city}
              onChange={(e) => setForm({ ...form, location: { ...form.location, city: e.target.value } })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">State</label>
            <input
              type="text"
              className="form-control"
              value={form.location.state}
              onChange={(e) => setForm({ ...form, location: { ...form.location, state: e.target.value } })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Capacity (Units) *</label>
            <input
              type="number"
              min="1"
              className="form-control"
              value={form.capacity}
              onChange={(e) => setForm({ ...form, capacity: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select
              className="form-control"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="Active">Active</option>
              <option value="Maintenance">Maintenance</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="form-group full">
            <label className="form-label">Street Address</label>
            <input
              type="text"
              className="form-control"
              value={form.location.address}
              onChange={(e) => setForm({ ...form, location: { ...form.location, address: e.target.value } })}
            />
          </div>
        </form>
      </Modal>

      {/* Transfer Modal */}
      <Modal
        isOpen={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="Transfer Stock Between Warehouses"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setTransferOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="transfer-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Transferring...' : 'Execute Stock Transfer'}
            </button>
          </>
        }
      >
        <form id="transfer-form" onSubmit={handleTransfer} className="form-grid">
          <div className="form-group full">
            <label className="form-label">Product *</label>
            <select
              className="form-control"
              value={transferForm.product}
              onChange={(e) => setTransferForm({ ...transferForm, product: e.target.value })}
              required
            >
              <option value="">Select Product</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Source Warehouse *</label>
            <select
              className="form-control"
              value={transferForm.fromWarehouse}
              onChange={(e) => setTransferForm({ ...transferForm, fromWarehouse: e.target.value })}
              required
            >
              {warehouses.map((w) => (
                <option key={w._id} value={w._id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Destination Warehouse *</label>
            <select
              className="form-control"
              value={transferForm.toWarehouse}
              onChange={(e) => setTransferForm({ ...transferForm, toWarehouse: e.target.value })}
              required
            >
              {warehouses.map((w) => (
                <option key={w._id} value={w._id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Quantity *</label>
            <input
              type="number"
              min="1"
              className="form-control"
              value={transferForm.quantity}
              onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Transfer Notes</label>
            <input
              type="text"
              className="form-control"
              placeholder="Rebalancing reason..."
              value={transferForm.notes}
              onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      {/* Warehouse Stock Detail Modal */}
      <Modal
        isOpen={Boolean(stockDetail)}
        onClose={() => setStockDetail(null)}
        title={stockDetail ? `${stockDetail.name} — On-Hand Inventory` : 'Warehouse Stock'}
        size="lg"
      >
        {stockDetail && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th>Bin</th>
                  <th>Quantity</th>
                  <th>Value</th>
                </tr>
              </thead>
              <tbody>
                {stockDetail.stock?.length ? (
                  stockDetail.stock.map((s) => (
                    <tr key={s._id}>
                      <td>{s.product?.sku}</td>
                      <td>{s.product?.name}</td>
                      <td>{s.binLocation}</td>
                      <td><strong>{s.quantity}</strong> {s.product?.unit}</td>
                      <td>{formatCurrency(s.quantity * (s.product?.unitPrice || 0))}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      No inventory stored in this warehouse yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Warehouse"
        message={`Are you sure you want to delete "${confirmDelete?.name}"?`}
      />
    </div>
  );
};

export default WarehousesPage;
