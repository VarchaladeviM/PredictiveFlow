import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  DollarSign,
  Truck,
  ClipboardList,
  AlertTriangle,
  XCircle,
  Clock,
  TrendingUp,
  ArrowRight,
  BellRing,
  Activity,
  ShieldAlert,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { dashboardService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/formatters';

const DashboardPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const toast = useToast();

  useEffect(() => {
    const load = async () => {
      try {
        const res = await dashboardService.getSummary();
        setData(res.data);
      } catch (err) {
        toast.error(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="loading-state">
        <div className="spinner" />
        <span>Loading live supply chain telemetry...</span>
      </div>
    );
  }

  if (!data) {
    return <div className="card">Unable to load dashboard metrics.</div>;
  }

  const {
    kpis,
    predictedDemandOverview,
    monthlySalesChart,
    inventoryTrendChart,
    recentActivities,
    criticalAlerts,
  } = data;

  const maxForecastUnits = Math.max(
    1,
    ...(predictedDemandOverview.topProducts || []).map((p) => p.next30Days || 0)
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Welcome back, {user?.name?.split(' ')[0]}</h1>
          <p>
            Real-time inventory valuation, fulfillment velocity, and predictive demand across all hubs.
          </p>
        </div>
        <div className="page-actions">
          <Link to="/risk-analysis" className="btn btn-secondary">
            <ShieldAlert size={16} />
            Risk Radar
          </Link>
          <Link to="/forecasting" className="btn btn-secondary">
            <TrendingUp size={16} />
            Forecasts
          </Link>
          <Link to="/reorder-recommendations" className="btn btn-primary">
            Smart Reorders
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="kpi-grid">
        <StatCard
          title="Total Inventory Value"
          value={formatCurrency(kpis.totalInventoryValue)}
          meta="Real-time warehouse stock valuation"
          icon={DollarSign}
          variant="success"
          badge={<span className="badge badge-success">Live</span>}
        />
        <StatCard
          title="Total Products"
          value={formatNumber(kpis.totalProducts)}
          meta="Active catalog SKUs monitored"
          icon={Package}
          variant="info"
        />
        <StatCard
          title="Active Suppliers"
          value={formatNumber(kpis.totalSuppliers)}
          meta="Qualified vendor partners"
          icon={Truck}
          variant="teal"
        />
        <StatCard
          title="Purchase Orders"
          value={formatNumber(kpis.totalPurchaseOrders)}
          meta={`Sales Rev: ${formatCurrency(kpis.totalSalesRevenue)}`}
          icon={ClipboardList}
          variant="info"
        />
      </div>

      {/* Operational Health Strip */}
      <div className="health-strip">
        <Link to="/inventory?stockStatus=low" className="health-strip-item">
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              Low Stock Products
            </div>
            <div className="tabular" style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>
              {formatNumber(kpis.lowStockProducts)}
            </div>
          </div>
          <div className="kpi-icon warning">
            <AlertTriangle size={18} />
          </div>
        </Link>

        <Link to="/inventory?stockStatus=out" className="health-strip-item">
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              Out-of-Stock SKUs
            </div>
            <div className="tabular" style={{ fontSize: 22, fontWeight: 700, marginTop: 2, color: kpis.outOfStockProducts > 0 ? 'var(--danger)' : 'inherit' }}>
              {formatNumber(kpis.outOfStockProducts)}
            </div>
          </div>
          <div className="kpi-icon danger">
            <XCircle size={18} />
          </div>
        </Link>

        <Link to="/purchase-orders" className="health-strip-item">
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              Pending Orders
            </div>
            <div className="tabular" style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>
              {formatNumber(kpis.pendingOrders)}
            </div>
          </div>
          <div className="kpi-icon warning">
            <Clock size={18} />
          </div>
        </Link>

        <Link to="/forecasting" className="health-strip-item">
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              Predicted 30d Demand
            </div>
            <div className="tabular" style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>
              {formatNumber(predictedDemandOverview.next30Days)} <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-muted)' }}>units</span>
            </div>
          </div>
          <div className="kpi-icon teal">
            <TrendingUp size={18} />
          </div>
        </Link>
      </div>

      {/* Charts Row */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Monthly Sales Revenue</h3>
              <p className="card-subtitle">Trailing 6-month commercial revenue trajectory</p>
            </div>
            <Link to="/sales-orders" className="btn btn-secondary btn-sm">
              Sales Orders
            </Link>
          </div>
          <div style={{ width: '100%', height: 290 }}>
            <ResponsiveContainer>
              <AreaChart data={monthlySalesChart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [formatCurrency(value), 'Revenue']}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-color)',
                    borderRadius: 10,
                    boxShadow: 'var(--shadow-md)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue ($)"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#salesRev)"
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Inventory Flow Trend (14 Days)</h3>
              <p className="card-subtitle">Inbound stock receipts vs. outbound fulfillment units</p>
            </div>
            <Link to="/inventory" className="btn btn-secondary btn-sm">
              Stock Ledger
            </Link>
          </div>
          <div style={{ width: '100%', height: 290 }}>
            <ResponsiveContainer>
              <BarChart data={inventoryTrendChart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-color)',
                    borderRadius: 10,
                    boxShadow: 'var(--shadow-md)',
                  }}
                />
                <Legend />
                <Bar dataKey="inbound" name="Inbound Units" fill="#0D9488" radius={[5, 5, 0, 0]} />
                <Bar dataKey="outbound" name="Outbound Units" fill="#2563EB" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Operational Grid */}
      <div className="grid-3">
        {/* Predicted Demand Overview */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Predicted Demand Overview</h3>
              <p className="card-subtitle">
                7d: {formatNumber(predictedDemandOverview.next7Days)} &middot; 90d:{' '}
                {formatNumber(predictedDemandOverview.next90Days)} units
              </p>
            </div>
            <Link to="/forecasting" className="btn btn-ghost btn-sm">
              Details
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {predictedDemandOverview.topProducts.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', margin: 0 }}>No forecast data available yet.</p>
            ) : (
              predictedDemandOverview.topProducts.map((item) => {
                const pct = Math.round((item.next30Days / maxForecastUnits) * 100);
                return (
                  <div
                    key={item.productId}
                    style={{
                      padding: '11px 13px',
                      borderRadius: 10,
                      backgroundColor: 'var(--bg-hover)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        marginBottom: 6,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: 13.5,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {item.name}
                        </div>
                        <div className="mono-code" style={{ color: 'var(--text-muted)' }}>
                          {item.sku} &middot; 7d: {item.next7Days} units
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div className="tabular" style={{ fontWeight: 700, fontSize: 14 }}>
                          {item.next30Days} units
                        </div>
                        <span
                          className={`badge ${
                            item.trendDirection === 'Increasing'
                              ? 'badge-teal'
                              : item.trendDirection === 'Decreasing'
                              ? 'badge-warning'
                              : 'badge-neutral'
                          }`}
                          style={{ fontSize: 11, padding: '1px 7px' }}
                        >
                          {item.trendDirection}
                        </span>
                      </div>
                    </div>
                    <div className="progress-track" style={{ height: 5 }}>
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Critical Alerts */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Critical Alerts</h3>
              <p className="card-subtitle">Unread stock, PO, and supplier delay alerts</p>
            </div>
            <Link to="/notifications" className="btn btn-ghost btn-sm">
              All Alerts
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {criticalAlerts.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', margin: 0 }}>All clear! No unread alerts.</p>
            ) : (
              criticalAlerts.slice(0, 5).map((alert) => (
                <div
                  key={alert._id}
                  style={{
                    padding: '11px 13px',
                    borderRadius: 10,
                    border: '1px solid var(--border-color)',
                    borderLeft: `3.5px solid ${
                      alert.severity === 'critical'
                        ? 'var(--danger)'
                        : alert.severity === 'warning'
                        ? 'var(--warning)'
                        : 'var(--secondary)'
                    }`,
                    display: 'flex',
                    gap: 10,
                    alignItems: 'flex-start',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <BellRing
                    size={16}
                    color={alert.severity === 'critical' ? 'var(--danger)' : 'var(--warning)'}
                    style={{ marginTop: 2, flexShrink: 0 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'center' }}>
                      <strong style={{ fontSize: 13 }}>{alert.title}</strong>
                      <StatusBadge status={alert.severity} showDot={false} />
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3, lineHeight: 1.45 }}>
                      {alert.message}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Audit Activity Timeline */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Activity Timeline</h3>
              <p className="card-subtitle">Recent operational audit trail</p>
            </div>
          </div>
          <div className="timeline-list">
            {recentActivities.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', margin: 0 }}>No recent activity logged.</p>
            ) : (
              recentActivities.slice(0, 6).map((act) => (
                <div key={act._id} className="timeline-item">
                  <div className="timeline-dot">
                    <Activity size={12} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, lineHeight: 1.4 }}>{act.description}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      <strong>{act.userName}</strong> &middot; {formatDateTime(act.createdAt)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
