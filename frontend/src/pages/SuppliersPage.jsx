import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Eye, Pencil, Trash2 } from 'lucide-react';
import { supplierService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';
import { formatCurrency, formatDate } from '../utils/formatters';

const emptySupplier = {
  name: '',
  code: '',
  contactPerson: '',
  email: '',
  phone: '',
  address: { street: '', city: '', state: '', country: 'USA', postalCode: '' },
  categories: '',
  paymentTerms: 'Net 30',
  averageLeadTimeDays: 5,
  reliabilityScore: 90,
  status: 'Active',
  notes: '',
};

const SuppliersPage = () => {
  const { hasRole } = useAuth();
  const toast = useToast();
  const canManage = hasRole('Admin', 'Manager');

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptySupplier);
  const [saving, setSaving] = useState(false);

  const [detailModal, setDetailModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await supplierService.getAll({ search, status: statusFilter, page, limit: 12 });
      setSuppliers(res.data || []);
      setMeta(res.meta || { total: 0, totalPages: 1 });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptySupplier);
    setModalOpen(true);
  };

  const openEdit = (sup) => {
    setEditing(sup);
    setForm({
      name: sup.name || '',
      code: sup.code || '',
      contactPerson: sup.contactPerson || '',
      email: sup.email || '',
      phone: sup.phone || '',
      address: {
        street: sup.address?.street || '',
        city: sup.address?.city || '',
        state: sup.address?.state || '',
        country: sup.address?.country || 'USA',
        postalCode: sup.address?.postalCode || '',
      },
      categories: (sup.categories || []).join(', '),
      paymentTerms: sup.paymentTerms || 'Net 30',
      averageLeadTimeDays: sup.averageLeadTimeDays ?? 5,
      reliabilityScore: sup.reliabilityScore ?? 90,
      status: sup.status || 'Active',
      notes: sup.notes || '',
    });
    setModalOpen(true);
  };

  const openDetail = async (id) => {
    try {
      const res = await supplierService.getById(id);
      setDetailModal(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        averageLeadTimeDays: Number(form.averageLeadTimeDays),
        reliabilityScore: Number(form.reliabilityScore),
        categories: form.categories
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
      };
      if (editing) {
        await supplierService.update(editing._id, payload);
        toast.success('Supplier updated successfully');
      } else {
        await supplierService.create(payload);
        toast.success('Supplier added successfully');
      }
      setModalOpen(false);
      loadSuppliers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await supplierService.remove(confirmDelete._id);
      toast.success('Supplier deleted successfully');
      setConfirmDelete(null);
      loadSuppliers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Supplier',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Code: {r.code} &middot; {r.paymentTerms}</div>
        </div>
      ),
    },
    {
      key: 'contactPerson',
      label: 'Contact',
      render: (r) => (
        <div>
          <div>{r.contactPerson}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.email} &middot; {r.phone}</div>
        </div>
      ),
    },
    {
      key: 'averageLeadTimeDays',
      label: 'Avg Lead Time',
      render: (r) => `${r.averageLeadTimeDays} days`,
    },
    {
      key: 'reliabilityScore',
      label: 'Reliability Score',
      render: (r) => (
        <div style={{ minWidth: 130 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
            <strong>{r.reliabilityScore}/100</strong>
            <span style={{ color: 'var(--text-muted)' }}>On-time: {r.onTimeDeliveryRate}%</span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${r.reliabilityScore}%`,
                backgroundColor:
                  r.reliabilityScore >= 85
                    ? 'var(--success)'
                    : r.reliabilityScore >= 70
                    ? 'var(--warning)'
                    : 'var(--danger)',
              }}
            />
          </div>
        </div>
      ),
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
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => openDetail(r._id)}>
            <Eye size={14} />
            View
          </button>
          {canManage && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(r)}>
                <Pencil size={14} />
                Edit
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(r)}>
                <Trash2 size={14} />
                Delete
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Supplier Directory &amp; Performance</h1>
          <p>Manage vendor contacts, lead times, delivery history, and reliability scores.</p>
        </div>
        {canManage && (
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} />
            Add Supplier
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
                placeholder="Search supplier name, code, or contact..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <select
              className="form-control"
              style={{ width: 170 }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="Active">Active</option>
              <option value="On Hold">On Hold</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={suppliers}
          loading={loading}
          pagination={{ page, totalPages: meta.totalPages, total: meta.total, onPageChange: setPage }}
        />
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Supplier: ${editing.name}` : 'Add Supplier'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="supplier-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Supplier'}
            </button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group">
            <label className="form-label">Supplier Name *</label>
            <input
              type="text"
              className="form-control"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Supplier Code *</label>
            <input
              type="text"
              className="form-control"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Contact Person *</label>
            <input
              type="text"
              className="form-control"
              value={form.contactPerson}
              onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Email *</label>
            <input
              type="email"
              className="form-control"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Phone *</label>
            <input
              type="text"
              className="form-control"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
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
              <option value="On Hold">On Hold</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Avg Lead Time (Days)</label>
            <input
              type="number"
              min="1"
              className="form-control"
              value={form.averageLeadTimeDays}
              onChange={(e) => setForm({ ...form, averageLeadTimeDays: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Reliability Score (0-100)</label>
            <input
              type="number"
              min="0"
              max="100"
              className="form-control"
              value={form.reliabilityScore}
              onChange={(e) => setForm({ ...form, reliabilityScore: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">City</label>
            <input
              type="text"
              className="form-control"
              value={form.address.city}
              onChange={(e) => setForm({ ...form, address: { ...form.address, city: e.target.value } })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Payment Terms</label>
            <input
              type="text"
              className="form-control"
              value={form.paymentTerms}
              onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label className="form-label">Supplied Categories (comma-separated)</label>
            <input
              type="text"
              className="form-control"
              placeholder="IoT & Sensors, Hardware & Scanners"
              value={form.categories}
              onChange={(e) => setForm({ ...form, categories: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label className="form-label">Notes</label>
            <textarea
              rows={2}
              className="form-control"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={detailModal ? `${detailModal.name} (${detailModal.code})` : 'Supplier Details'}
        size="lg"
      >
        {detailModal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="grid-3" style={{ marginBottom: 0 }}>
              <div className="kpi-card">
                <span className="kpi-label">Reliability Score</span>
                <span className="kpi-value">{detailModal.reliabilityScore}/100</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">On-Time Rate</span>
                <span className="kpi-value">{detailModal.onTimeDeliveryRate}%</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Deliveries (Late)</span>
                <span className="kpi-value">
                  {detailModal.totalOrdersDelivered} ({detailModal.delayedDeliveries})
                </span>
              </div>
            </div>

            <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
              <strong>Contact:</strong> {detailModal.contactPerson} &middot; {detailModal.email} &middot;{' '}
              {detailModal.phone}
              <br />
              <strong>Location:</strong> {detailModal.address?.street}, {detailModal.address?.city},{' '}
              {detailModal.address?.state} {detailModal.address?.country}
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px' }}>Purchase Order Delivery History</h4>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>PO Number</th>
                      <th>Warehouse</th>
                      <th>Expected Date</th>
                      <th>Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailModal.deliveryHistory?.length ? (
                      detailModal.deliveryHistory.map((po) => (
                        <tr key={po._id}>
                          <td><strong>{po.poNumber}</strong></td>
                          <td>{po.warehouse?.name}</td>
                          <td>{formatDate(po.expectedDeliveryDate)}</td>
                          <td>{formatCurrency(po.totalAmount)}</td>
                          <td><StatusBadge status={po.status} /></td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                          No purchase orders recorded with this supplier.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Supplier"
        message={`Are you sure you want to delete supplier "${confirmDelete?.name}"?`}
      />
    </div>
  );
};

export default SuppliersPage;
