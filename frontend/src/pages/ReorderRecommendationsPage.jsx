import { useCallback, useEffect, useState } from 'react';
import { Sparkles, ShoppingBag, RefreshCw } from 'lucide-react';
import { intelligenceService, supplierService, warehouseService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import StatCard from '../components/StatCard';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { formatCurrency, formatNumber } from '../utils/formatters';

const ReorderRecommendationsPage = () => {
  const { hasRole } = useAuth();
  const toast = useToast();
  const canCreatePO = hasRole('Admin', 'Manager');

  const [recommendations, setRecommendations] = useState([]);
  const [meta, setMeta] = useState({ totalRecommendations: 0, criticalCount: 0, totalEstimatedSpend: 0 });
  const [loading, setLoading] = useState(true);

  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [poModalRec, setPoModalRec] = useState(null);
  const [poForm, setPoForm] = useState({ supplierId: '', warehouseId: '', quantity: 10, unitCost: 0 });
  const [submitting, setSubmitting] = useState(false);

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await intelligenceService.getRecommendations();
      setRecommendations(res.data || []);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecommendations();
    Promise.all([supplierService.getAll({ limit: 100 }), warehouseService.getAll()])
      .then(([s, w]) => {
        setSuppliers(s.data || []);
        setWarehouses(w.data || []);
      })
      .catch(() => {});
  }, [loadRecommendations]);

  const openCreatePO = (rec) => {
    setPoModalRec(rec);
    setPoForm({
      supplierId: rec.recommendedSupplier?._id || suppliers[0]?._id || '',
      warehouseId: rec.targetWarehouse?._id || warehouses[0]?._id || '',
      quantity: rec.suggestedQuantity,
      unitCost: rec.unitCost,
    });
  };

  const handleConfirmPO = async (e) => {
    e.preventDefault();
    if (!poModalRec) return;
    setSubmitting(true);
    try {
      const res = await intelligenceService.createPOFromRecommendation({
        productId: poModalRec.product._id,
        supplierId: poForm.supplierId,
        warehouseId: poForm.warehouseId,
        quantity: Number(poForm.quantity),
        unitCost: Number(poForm.unitCost),
      });
      toast.success(res.message || 'Purchase Order created from recommendation');
      setPoModalRec(null);
      loadRecommendations();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'product',
      label: 'Product',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.product.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {r.product.sku} &middot; Min: {r.product.reorderLevel}
          </div>
        </div>
      ),
    },
    {
      key: 'stock',
      label: 'Current / Incoming',
      render: (r) => (
        <div>
          <strong>{r.currentStock}</strong> on hand
          {r.incomingStock > 0 && (
            <div style={{ fontSize: 12, color: 'var(--accent)' }}>+{r.incomingStock} incoming PO</div>
          )}
        </div>
      ),
    },
    {
      key: 'forecast',
      label: '30d Forecast',
      render: (r) => (
        <div>
          <strong>{r.forecasted30DayDemand}</strong> {r.product.unit}
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {r.daysOfCover !== null ? `~${r.daysOfCover}d cover` : 'Low velocity'}
          </div>
        </div>
      ),
    },
    {
      key: 'suggested',
      label: 'Suggested Order',
      render: (r) => (
        <div>
          <strong style={{ color: 'var(--secondary)' }}>
            {formatNumber(r.suggestedQuantity)} {r.product.unit}
          </strong>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatCurrency(r.estimatedCost)}</div>
        </div>
      ),
    },
    {
      key: 'supplier',
      label: 'Recommended Supplier',
      render: (r) =>
        r.recommendedSupplier ? (
          <div>
            <div style={{ fontWeight: 500 }}>{r.recommendedSupplier.name}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Score: {r.recommendedSupplier.reliabilityScore}/100 &middot; {r.recommendedSupplier.averageLeadTimeDays}d lead
            </div>
          </div>
        ) : (
          '-'
        ),
    },
    {
      key: 'urgency',
      label: 'Urgency',
      render: (r) => <StatusBadge status={r.urgency} />,
    },
    {
      key: 'actions',
      label: 'Action',
      render: (r) =>
        canCreatePO ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openCreatePO(r)}>
            <ShoppingBag size={14} />
            Create PO
          </button>
        ) : (
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Manager approval req.</span>
        ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Smart Reorder Recommendations</h1>
          <p>
            Replenishment quantities calculated from available stock, open POs, reorder levels, 30-day forecasted demand, and supplier performance.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={loadRecommendations}>
          <RefreshCw size={16} />
          Recalculate Suggestions
        </button>
      </div>

      <div className="kpi-grid">
        <StatCard
          title="SKUs Needing Reorder"
          value={meta.totalRecommendations}
          icon={Sparkles}
          variant="info"
        />
        <StatCard
          title="Critical Stockouts"
          value={meta.criticalCount}
          icon={Sparkles}
          variant="danger"
        />
        <StatCard
          title="Estimated Replenishment Cost"
          value={formatCurrency(meta.totalEstimatedSpend)}
          icon={ShoppingBag}
          variant="teal"
        />
      </div>

      <div className="card">
        <DataTable
          columns={columns}
          data={recommendations}
          loading={loading}
          emptyTitle="All Stock Levels Optimal"
          emptyDescription="No products currently fall below reorder thresholds or forecasted safety stock."
        />
      </div>

      <Modal
        isOpen={Boolean(poModalRec)}
        onClose={() => setPoModalRec(null)}
        title={poModalRec ? `Generate PO — ${poModalRec.product.name}` : 'Create Purchase Order'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setPoModalRec(null)}>
              Cancel
            </button>
            <button type="submit" form="rec-po-form" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating PO...' : 'Create Purchase Order'}
            </button>
          </>
        }
      >
        {poModalRec && (
          <form id="rec-po-form" onSubmit={handleConfirmPO} className="form-grid">
            <div className="form-group full">
              <div
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  padding: 12,
                  borderRadius: 8,
                  fontSize: 13,
                }}
              >
                {poModalRec.reason}
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Supplier *</label>
              <select
                className="form-control"
                value={poForm.supplierId}
                onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}
                required
              >
                {suppliers.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} (Score: {s.reliabilityScore})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Destination Warehouse *</label>
              <select
                className="form-control"
                value={poForm.warehouseId}
                onChange={(e) => setPoForm({ ...poForm, warehouseId: e.target.value })}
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
              <label className="form-label">Order Quantity *</label>
              <input
                type="number"
                min="1"
                className="form-control"
                value={poForm.quantity}
                onChange={(e) => setPoForm({ ...poForm, quantity: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Unit Cost ($) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="form-control"
                value={poForm.unitCost}
                onChange={(e) => setPoForm({ ...poForm, unitCost: e.target.value })}
                required
              />
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default ReorderRecommendationsPage;
