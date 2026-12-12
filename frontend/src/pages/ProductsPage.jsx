import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Eye, Pencil, Trash2 } from 'lucide-react';
import { productService, supplierService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';
import { formatCurrency, formatDate } from '../utils/formatters';

const emptyForm = {
  name: '',
  sku: '',
  category: '',
  description: '',
  unitPrice: '',
  costPrice: '',
  unit: 'pcs',
  reorderLevel: 20,
  optimalStockLevel: 100,
  leadTimeDays: 7,
  preferredSupplier: '',
  status: 'Active',
};

const ProductsPage = () => {
  const { hasRole } = useAuth();
  const toast = useToast();
  const canManage = hasRole('Admin', 'Manager');

  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await productService.getAll({
        search,
        category: categoryFilter,
        status: statusFilter,
        page,
        limit: 12,
      });
      setProducts(res.data || []);
      setMeta(res.meta || { total: 0, totalPages: 1 });
      if (res.meta?.categories) setCategories(res.meta.categories);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, statusFilter, page]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    supplierService
      .getAll({ limit: 100 })
      .then((res) => setSuppliers(res.data || []))
      .catch(() => {});
  }, []);

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setForm({
      name: product.name || '',
      sku: product.sku || '',
      category: product.category || '',
      description: product.description || '',
      unitPrice: product.unitPrice ?? '',
      costPrice: product.costPrice ?? '',
      unit: product.unit || 'pcs',
      reorderLevel: product.reorderLevel ?? 20,
      optimalStockLevel: product.optimalStockLevel ?? 100,
      leadTimeDays: product.leadTimeDays ?? 7,
      preferredSupplier: product.preferredSupplier?._id || product.preferredSupplier || '',
      status: product.status || 'Active',
    });
    setModalOpen(true);
  };

  const openDetails = async (id) => {
    try {
      const res = await productService.getById(id);
      setDetailProduct(res.data);
      setDetailOpen(true);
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
        unitPrice: Number(form.unitPrice),
        costPrice: Number(form.costPrice || 0),
        reorderLevel: Number(form.reorderLevel),
        optimalStockLevel: Number(form.optimalStockLevel || 100),
        leadTimeDays: Number(form.leadTimeDays || 7),
        preferredSupplier: form.preferredSupplier || null,
      };
      if (editingProduct) {
        await productService.update(editingProduct._id, payload);
        toast.success('Product updated successfully');
      } else {
        await productService.create(payload);
        toast.success('Product created successfully');
      }
      setModalOpen(false);
      loadProducts();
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
      await productService.remove(confirmDelete._id);
      toast.success('Product deleted successfully');
      setConfirmDelete(null);
      loadProducts();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Product',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>SKU: {r.sku}</div>
        </div>
      ),
    },
    { key: 'category', label: 'Category' },
    {
      key: 'unitPrice',
      label: 'Unit Price',
      render: (r) => formatCurrency(r.unitPrice),
    },
    {
      key: 'totalStock',
      label: 'Total Stock',
      render: (r) => (
        <div>
          <strong>{r.totalStock}</strong> {r.unit}{' '}
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>(Min: {r.reorderLevel})</span>
        </div>
      ),
    },
    {
      key: 'stockHealth',
      label: 'Stock Health',
      render: (r) => <StatusBadge status={r.stockHealth} />,
    },
    {
      key: 'status',
      label: 'Catalog Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'createdAt',
      label: 'Created',
      render: (r) => formatDate(r.createdAt),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="table-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => openDetails(r._id)}
            title="View Product Details"
          >
            <Eye size={14} />
            View
          </button>
          {canManage && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => openEditModal(r)}
                title="Edit Product"
              >
                <Pencil size={14} />
                Edit
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setConfirmDelete(r)}
                title="Delete Product"
              >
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
          <h1>Product Catalog</h1>
          <p>Manage SKUs, pricing, reorder thresholds, and supplier assignments.</p>
        </div>
        {canManage && (
          <div className="page-actions">
            <button type="button" className="btn btn-primary" onClick={openCreateModal}>
              <Plus size={16} />
              Add Product
            </button>
          </div>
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
                placeholder="Search by product name, SKU, or category..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <select
              className="form-control"
              style={{ width: 190 }}
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <select
              className="form-control"
              style={{ width: 160 }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Discontinued">Discontinued</option>
            </select>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={products}
          loading={loading}
          emptyTitle="No products found"
          pagination={{
            page,
            totalPages: meta.totalPages,
            total: meta.total,
            onPageChange: setPage,
          }}
        />
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProduct ? `Edit Product: ${editingProduct.sku}` : 'Add New Product'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="product-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
            </button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group">
            <label className="form-label">Product Name *</label>
            <input
              type="text"
              className="form-control"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">SKU *</label>
            <input
              type="text"
              className="form-control"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Category *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g., IoT & Sensors"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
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
              <option value="Inactive">Inactive</option>
              <option value="Discontinued">Discontinued</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Unit Price ($) *</label>
            <input
              type="number"
              min="0"
              step="0.01"
              className="form-control"
              value={form.unitPrice}
              onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Cost Price ($)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              className="form-control"
              value={form.costPrice}
              onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Reorder Level *</label>
            <input
              type="number"
              min="0"
              className="form-control"
              value={form.reorderLevel}
              onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Optimal Stock Level</label>
            <input
              type="number"
              min="0"
              className="form-control"
              value={form.optimalStockLevel}
              onChange={(e) => setForm({ ...form, optimalStockLevel: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Unit of Measure</label>
            <input
              type="text"
              className="form-control"
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Preferred Supplier</label>
            <select
              className="form-control"
              value={form.preferredSupplier}
              onChange={(e) => setForm({ ...form, preferredSupplier: e.target.value })}
            >
              <option value="">-- None Selected --</option>
              {suppliers.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group full">
            <label className="form-label">Description</label>
            <textarea
              rows={3}
              className="form-control"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      {/* Product Details Modal */}
      <Modal
        isOpen={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailProduct ? `${detailProduct.name} (${detailProduct.sku})` : 'Product Details'}
        size="lg"
      >
        {detailProduct && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="grid-3" style={{ marginBottom: 0 }}>
              <div className="kpi-card">
                <span className="kpi-label">Total Stock</span>
                <span className="kpi-value">
                  {detailProduct.totalStock} {detailProduct.unit}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Unit Price</span>
                <span className="kpi-value">{formatCurrency(detailProduct.unitPrice)}</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">30d Predicted Demand</span>
                <span className="kpi-value">
                  {detailProduct.forecast?.predictions?.next30Days ?? 0} {detailProduct.unit}
                </span>
              </div>
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px' }}>Description &amp; Metadata</h4>
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                {detailProduct.description || 'No description provided.'}
              </p>
              <div style={{ marginTop: 8, fontSize: 13, color: 'var(--text-muted)' }}>
                Category: <strong>{detailProduct.category}</strong> &middot; Reorder Threshold:{' '}
                <strong>{detailProduct.reorderLevel}</strong> &middot; Preferred Supplier:{' '}
                <strong>{detailProduct.preferredSupplier?.name || 'Unassigned'}</strong>
              </div>
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px' }}>Warehouse Stock Distribution</h4>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Warehouse</th>
                      <th>Code</th>
                      <th>Bin</th>
                      <th>Quantity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailProduct.warehouseStocks?.length ? (
                      detailProduct.warehouseStocks.map((ws) => (
                        <tr key={ws._id}>
                          <td>{ws.warehouse?.name}</td>
                          <td>{ws.warehouse?.code}</td>
                          <td>{ws.binLocation}</td>
                          <td>
                            <strong>{ws.quantity}</strong> {detailProduct.unit}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                          No warehouse inventory records yet.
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
        title="Delete Product"
        message={`Are you sure you want to delete "${confirmDelete?.name}" (${confirmDelete?.sku})?`}
      />
    </div>
  );
};

export default ProductsPage;
