import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpDown, Search, PlusCircle, History, Package, DollarSign, AlertTriangle, XCircle } from 'lucide-react';
import { inventoryService, productService, warehouseService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useToast } from '../hooks/useToast';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/formatters';

const InventoryPage = () => {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState('stock');
  const [items, setItems] = useState([]);
  const [movements, setMovements] = useState([]);
  const [summary, setSummary] = useState({});
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [stockStatus, setStockStatus] = useState(() => searchParams.get('stockStatus') || '');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    product: '',
    warehouse: '',
    type: 'IN',
    quantity: 10,
    reason: '',
    binLocation: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadStock = useCallback(async () => {
    setLoading(true);
    try {
      const res = await inventoryService.getAll({
        search,
        warehouse: warehouseFilter,
        stockStatus,
        page,
        limit: 12,
      });
      setItems(res.data || []);
      setMeta(res.meta || { total: 0, totalPages: 1 });
      if (res.meta?.summary) setSummary(res.meta.summary);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, warehouseFilter, stockStatus, page]);

  const loadMovements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await inventoryService.getMovements({
        warehouse: warehouseFilter,
        page,
        limit: 15,
      });
      setMovements(res.data || []);
      setMeta(res.meta || { total: 0, totalPages: 1 });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [warehouseFilter, page]);

  useEffect(() => {
    if (tab === 'stock') loadStock();
    else loadMovements();
  }, [tab, loadStock, loadMovements]);

  useEffect(() => {
    Promise.all([productService.getAll({ limit: 100 }), warehouseService.getAll()])
      .then(([pRes, wRes]) => {
        setProducts(pRes.data || []);
        setWarehouses(wRes.data || []);
      })
      .catch(() => {});
  }, []);

  const openAdjustModal = (preset = null) => {
    setAdjustForm({
      product: preset?.product?._id || products[0]?._id || '',
      warehouse: preset?.warehouse?._id || warehouses[0]?._id || '',
      type: 'IN',
      quantity: 10,
      reason: '',
      binLocation: preset?.binLocation || 'A-01',
    });
    setAdjustOpen(true);
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await inventoryService.adjust({
        ...adjustForm,
        quantity: Number(adjustForm.quantity),
      });
      toast.success('Stock level adjusted and logged successfully');
      setAdjustOpen(false);
      if (tab === 'stock') loadStock();
      else loadMovements();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const stockColumns = [
    {
      key: 'product',
      label: 'Product',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.product?.name}</div>
          <div className="mono-code" style={{ color: 'var(--text-muted)' }}>
            {r.product?.sku} &middot; {r.product?.category}
          </div>
        </div>
      ),
    },
    {
      key: 'warehouse',
      label: 'Warehouse',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 500 }}>{r.warehouse?.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Bin: {r.binLocation}</div>
        </div>
      ),
    },
    {
      key: 'quantity',
      label: 'On Hand',
      render: (r) => (
        <div>
          <strong>{formatNumber(r.quantity)}</strong> {r.product?.unit}
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Reorder @ {r.product?.reorderLevel}
          </div>
        </div>
      ),
    },
    {
      key: 'stockValue',
      label: 'Stock Value',
      render: (r) => <strong>{formatCurrency(r.stockValue)}</strong>,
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
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => openAdjustModal(r)}
        >
          <ArrowUpDown size={14} />
          Adjust Stock
        </button>
      ),
    },
  ];

  const movementColumns = [
    {
      key: 'createdAt',
      label: 'Timestamp',
      render: (r) => formatDateTime(r.createdAt),
    },
    {
      key: 'product',
      label: 'Product',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.product?.name}</div>
          <div className="mono-code" style={{ color: 'var(--text-muted)' }}>{r.product?.sku}</div>
        </div>
      ),
    },
    {
      key: 'warehouse',
      label: 'Warehouse',
      render: (r) => r.warehouse?.name,
    },
    {
      key: 'type',
      label: 'Movement',
      render: (r) => <StatusBadge status={r.type} />,
    },
    {
      key: 'quantityChange',
      label: 'Delta',
      render: (r) => (
        <strong style={{ color: r.quantityChange >= 0 ? 'var(--success)' : 'var(--danger)' }}>
          {r.quantityChange > 0 ? `+${r.quantityChange}` : r.quantityChange}
        </strong>
      ),
    },
    {
      key: 'newQuantity',
      label: 'Balance',
      render: (r) => `${r.previousQuantity} -> ${r.newQuantity}`,
    },
    {
      key: 'reason',
      label: 'Reason / Reference',
      render: (r) => (
        <div>
          <div>{r.reason}</div>
          {r.performedBy?.name && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>By {r.performedBy.name}</div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Inventory &amp; Stock Control</h1>
          <p>Real-time warehouse stock levels, low-stock detection, and movement ledger.</p>
        </div>
        <div className="page-actions">
          <div className="segmented-tabs">
            <button
              type="button"
              className={`segmented-tab ${tab === 'stock' ? 'active' : ''}`}
              onClick={() => {
                setTab('stock');
                setPage(1);
              }}
            >
              Stock Levels
            </button>
            <button
              type="button"
              className={`segmented-tab ${tab === 'movements' ? 'active' : ''}`}
              onClick={() => {
                setTab('movements');
                setPage(1);
              }}
            >
              <History size={15} />
              Movement History
            </button>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => openAdjustModal(null)}>
            <PlusCircle size={16} />
            Adjust Stock
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <StatCard title="Total Stock Units" value={formatNumber(summary.totalUnits)} icon={Package} variant="info" />
        <StatCard title="Total Valuation" value={formatCurrency(summary.totalValue)} icon={DollarSign} variant="success" />
        <StatCard title="Low Stock Records" value={formatNumber(summary.lowStockCount)} icon={AlertTriangle} variant="warning" />
        <StatCard title="Out-of-Stock Records" value={formatNumber(summary.outOfStockCount)} icon={XCircle} variant="danger" />
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="filter-group">
            {tab === 'stock' && (
              <div className="search-box">
                <Search size={16} />
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search product, SKU, warehouse, or bin..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            )}
            <select
              className="form-control"
              style={{ width: 220 }}
              value={warehouseFilter}
              onChange={(e) => {
                setWarehouseFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Warehouses</option>
              {warehouses.map((w) => (
                <option key={w._id} value={w._id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>
            {tab === 'stock' && (
              <select
                className="form-control"
                style={{ width: 185 }}
                value={stockStatus}
                onChange={(e) => {
                  setStockStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Stock Health</option>
                <option value="healthy">In Stock (Healthy)</option>
                <option value="low">Low Stock</option>
                <option value="out">Out of Stock</option>
              </select>
            )}
          </div>
        </div>

        <DataTable
          columns={tab === 'stock' ? stockColumns : movementColumns}
          data={tab === 'stock' ? items : movements}
          loading={loading}
          pagination={{
            page,
            totalPages: meta.totalPages,
            total: meta.total,
            onPageChange: setPage,
          }}
        />
      </div>

      <Modal
        isOpen={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Add, Remove, or Reconcile Stock"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setAdjustOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="adjust-stock-form" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Updating...' : 'Apply Stock Adjustment'}
            </button>
          </>
        }
      >
        <form id="adjust-stock-form" onSubmit={handleAdjust} className="form-grid">
          <div className="form-group full">
            <label className="form-label">Product *</label>
            <select
              className="form-control"
              value={adjustForm.product}
              onChange={(e) => setAdjustForm({ ...adjustForm, product: e.target.value })}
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
            <label className="form-label">Warehouse *</label>
            <select
              className="form-control"
              value={adjustForm.warehouse}
              onChange={(e) => setAdjustForm({ ...adjustForm, warehouse: e.target.value })}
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
            <label className="form-label">Operation Type *</label>
            <select
              className="form-control"
              value={adjustForm.type}
              onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value })}
            >
              <option value="IN">Add Stock (IN)</option>
              <option value="OUT">Remove Stock (OUT)</option>
              <option value="ADJUSTMENT">Set Exact Count (AUDIT ADJUSTMENT)</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">
              {adjustForm.type === 'ADJUSTMENT' ? 'New Exact Quantity *' : 'Quantity *'}
            </label>
            <input
              type="number"
              min={adjustForm.type === 'ADJUSTMENT' ? 0 : 1}
              className="form-control"
              value={adjustForm.quantity}
              onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Bin Location</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g., A-01"
              value={adjustForm.binLocation}
              onChange={(e) => setAdjustForm({ ...adjustForm, binLocation: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label className="form-label">Reason for Adjustment *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g., Cycle count reconciliation, damaged unit removal, manual restock"
              value={adjustForm.reason}
              onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
              required
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default InventoryPage;
