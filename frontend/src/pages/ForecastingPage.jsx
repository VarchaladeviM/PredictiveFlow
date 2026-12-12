import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search, TrendingUp, AlertCircle, Info } from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { forecastService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import StatCard from '../components/StatCard';
import DataTable from '../components/DataTable';
import StatusBadge from '../components/StatusBadge';
import { formatNumber } from '../utils/formatters';

const ForecastingPage = () => {
  const { hasRole } = useAuth();
  const toast = useToast();
  const canRecalculate = hasRole('Admin', 'Manager');

  const [forecasts, setForecasts] = useState([]);
  const [meta, setMeta] = useState({});
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);

  const [search, setSearch] = useState('');
  const [confidenceFilter, setConfidenceFilter] = useState('');
  const [trendFilter, setTrendFilter] = useState('');

  const loadForecasts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await forecastService.getAll({
        search,
        confidence: confidenceFilter,
        trend: trendFilter,
      });
      const list = res.data || [];
      setForecasts(list);
      setMeta(res.meta || {});
      if (list.length > 0) {
        setSelected((prev) => list.find((f) => f._id === prev?._id) || list[0]);
      } else {
        setSelected(null);
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, confidenceFilter, trendFilter]);

  useEffect(() => {
    loadForecasts();
  }, [loadForecasts]);

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      const res = await forecastService.recalculate({});
      toast.success(res.message || 'Forecasts recalculated');
      await loadForecasts();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRecalculating(false);
    }
  };

  const columns = [
    {
      key: 'product',
      label: 'Product',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.product?.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {r.product?.sku} &middot; Stock: {r.currentStock} {r.product?.unit}
          </div>
        </div>
      ),
    },
    {
      key: 'avgDaily',
      label: 'Avg Daily',
      render: (r) => `${r.metrics?.avgDailyDemand ?? 0} / day`,
    },
    {
      key: 'next7',
      label: '7-Day Forecast',
      render: (r) => <strong>{formatNumber(r.predictions?.next7Days)}</strong>,
    },
    {
      key: 'next30',
      label: '30-Day Forecast',
      render: (r) => <strong>{formatNumber(r.predictions?.next30Days)}</strong>,
    },
    {
      key: 'next90',
      label: '90-Day Forecast',
      render: (r) => <strong>{formatNumber(r.predictions?.next90Days)}</strong>,
    },
    {
      key: 'trend',
      label: 'Trend',
      render: (r) => {
        const t = r.metrics?.trendDirection || 'Stable';
        const cls = t === 'Increasing' ? 'badge-teal' : t === 'Decreasing' ? 'badge-warning' : 'badge-neutral';
        return <span className={`badge ${cls}`}>{t}</span>;
      },
    },
    {
      key: 'confidence',
      label: 'Data Confidence',
      render: (r) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <StatusBadge status={r.confidenceLevel} />
          {r.isLimitedData && (
            <span style={{ fontSize: 11, color: 'var(--warning-text)' }}>Limited historical data</span>
          )}
        </div>
      ),
    },
    {
      key: 'action',
      label: 'Chart',
      render: (r) => (
        <button
          type="button"
          className={`btn btn-sm ${selected?._id === r._id ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setSelected(r)}
        >
          Inspect
        </button>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>AI Demand Forecasting</h1>
          <p>
            Statistical Weighted Moving Average (7/30/90-day) + Dampened Linear Trend Regression computed from historical Sales Orders.
          </p>
        </div>
        {canRecalculate && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleRecalculate}
            disabled={recalculating}
          >
            <RefreshCw size={16} />
            {recalculating ? 'Recalculating...' : 'Recalculate Forecasts'}
          </button>
        )}
      </div>

      <div className="kpi-grid">
        <StatCard
          title="7-Day Total Demand"
          value={`${formatNumber(meta.predictedNext7Days)} units`}
          meta={`Across ${meta.totalProductsAnalyzed || 0} active SKUs`}
          icon={TrendingUp}
          variant="info"
        />
        <StatCard
          title="30-Day Total Demand"
          value={`${formatNumber(meta.predictedNext30Days)} units`}
          meta="Primary procurement horizon"
          icon={TrendingUp}
          variant="teal"
        />
        <StatCard
          title="90-Day Total Demand"
          value={`${formatNumber(meta.predictedNext90Days)} units`}
          meta="Quarterly capacity horizon"
          icon={TrendingUp}
          variant="success"
        />
        <StatCard
          title="Limited-Data SKUs"
          value={formatNumber(meta.limitedDataCount)}
          meta="Products with < 14d or < 5 orders"
          icon={AlertCircle}
          variant="warning"
        />
      </div>

      {/* Selected Product Forecast Chart */}
      {selected && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title">
                Actual vs. Predicted Demand — {selected.product?.name} ({selected.product?.sku})
              </h3>
              <p className="card-subtitle">
                {selected.methodology} &middot; History: {selected.daysOfHistory} days ({selected.dataPointsCount} orders) &middot; Backtest MAE: {selected.metrics?.mae}, MAPE: {selected.metrics?.mape}%
              </p>
            </div>
            <StatusBadge status={selected.confidenceLevel} />
          </div>

          {selected.isLimitedData && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                backgroundColor: 'var(--warning-bg)',
                color: 'var(--warning-text)',
                padding: '10px 14px',
                borderRadius: 8,
                marginBottom: 14,
                fontSize: 13,
              }}
            >
              <Info size={17} />
              <span>
                <strong>Limited Historical Data Notice:</strong> {selected.dataNotice}
              </span>
            </div>
          )}

          {selected.dailySeries?.length > 0 ? (
            <div style={{ width: '100%', height: 320 }}>
              <ResponsiveContainer>
                <ComposedChart data={selected.dailySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 12, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-color)',
                      borderRadius: 8,
                    }}
                  />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="predicted"
                    name="Predicted Demand"
                    stroke="#0D9488"
                    fill="#0D9488"
                    fillOpacity={0.14}
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="actual"
                    name="Actual Historical Sales"
                    stroke="#2563EB"
                    strokeWidth={2}
                    dot={{ r: 2.5 }}
                    connectNulls={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-state">
              <h4>No Sales History Yet</h4>
              <p>Record sales orders for this product to generate a demand trend series.</p>
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: 12,
              marginTop: 14,
              paddingTop: 14,
              borderTop: '1px solid var(--border-color)',
            }}
          >
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>7-Day Moving Avg</div>
              <strong>{selected.metrics?.movingAvg7Day} / day</strong>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>30-Day Moving Avg</div>
              <strong>{selected.metrics?.movingAvg30Day} / day</strong>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>90-Day Moving Avg</div>
              <strong>{selected.metrics?.movingAvg90Day} / day</strong>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Trend Slope</div>
              <strong>
                {selected.metrics?.trendSlope > 0 ? `+${selected.metrics?.trendSlope}` : selected.metrics?.trendSlope}{' '}
                ({selected.metrics?.trendDirection})
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* Product-Wise Table */}
      <div className="card">
        <div className="filter-bar">
          <div className="filter-group">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                className="form-control"
                placeholder="Search product, SKU, or category..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="form-control"
              style={{ width: 170 }}
              value={confidenceFilter}
              onChange={(e) => setConfidenceFilter(e.target.value)}
            >
              <option value="">All Confidence</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <select
              className="form-control"
              style={{ width: 170 }}
              value={trendFilter}
              onChange={(e) => setTrendFilter(e.target.value)}
            >
              <option value="">All Trends</option>
              <option value="Increasing">Increasing</option>
              <option value="Stable">Stable</option>
              <option value="Decreasing">Decreasing</option>
            </select>
          </div>
        </div>

        <DataTable columns={columns} data={forecasts} loading={loading} />
      </div>
    </div>
  );
};

export default ForecastingPage;
