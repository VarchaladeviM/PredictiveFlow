import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, RefreshCw, ArrowRight, AlertTriangle, Package, Truck, TrendingUp } from 'lucide-react';
import { intelligenceService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useToast } from '../hooks/useToast';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';

const LEVELS = [
  { id: '', label: 'All Levels' },
  { id: 'Critical', label: 'Critical' },
  { id: 'High', label: 'High' },
  { id: 'Medium', label: 'Medium' },
  { id: 'Low', label: 'Low' },
];

const RiskAnalysisPage = () => {
  const toast = useToast();
  const [risks, setRisks] = useState([]);
  const [summary, setSummary] = useState({ totalRisks: 0, critical: 0, high: 0, medium: 0, low: 0 });
  const [loading, setLoading] = useState(true);
  const [riskLevel, setRiskLevel] = useState('');
  const [riskType, setRiskType] = useState('');

  const loadRisks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await intelligenceService.getRisks({ riskLevel, riskType });
      setRisks(res.data || []);
      if (res.meta) setSummary(res.meta);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [riskLevel, riskType]);

  useEffect(() => {
    loadRisks();
  }, [loadRisks]);

  const getRiskIcon = (type) => {
    if (type === 'Supplier Delivery Delay') return Truck;
    if (type === 'Unusual Sales Increase') return TrendingUp;
    if (type === 'Excess Inventory') return Package;
    return AlertTriangle;
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Supply Chain Risk Prediction &amp; Alerts</h1>
          <p>
            Automated risk scoring for stock shortages, reorder proximity, excess inventory, demand spikes, and supplier delays.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={loadRisks}>
            <RefreshCw size={16} />
            Refresh Analysis
          </button>
          <Link to="/reorder-recommendations" className="btn btn-primary">
            Smart Reorders
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>

      <div className="kpi-grid">
        <StatCard title="Critical Risks" value={summary.critical} meta="Immediate intervention" icon={ShieldAlert} variant="danger" />
        <StatCard title="High Risks" value={summary.high} meta="Action needed soon" icon={ShieldAlert} variant="warning" />
        <StatCard title="Medium Risks" value={summary.medium} meta="Monitor closely" icon={ShieldAlert} variant="info" />
        <StatCard title="Low Risks" value={summary.low} meta="Advisory optimization" icon={ShieldAlert} variant="teal" />
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="filter-group">
            <div className="segmented-tabs">
              {LEVELS.map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  className={`segmented-tab ${riskLevel === lvl.id ? 'active' : ''}`}
                  onClick={() => setRiskLevel(lvl.id)}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
            <select
              className="form-control"
              style={{ width: 240 }}
              value={riskType}
              onChange={(e) => setRiskType(e.target.value)}
            >
              <option value="">All Risk Categories</option>
              <option value="Stock Shortage">Stock Shortage</option>
              <option value="Approaching Reorder Level">Approaching Reorder Level</option>
              <option value="Excess Inventory">Excess Inventory</option>
              <option value="Unusual Sales Increase">Unusual Sales Increase</option>
              <option value="Supplier Delivery Delay">Supplier Delivery Delay</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <span>Evaluating supply chain risk vectors...</span>
          </div>
        ) : risks.length === 0 ? (
          <div className="empty-state">
            <h4>No Matching Risks</h4>
            <p>All evaluated supply chain indicators are currently within healthy thresholds.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {risks.map((risk) => {
              const RiskIcon = getRiskIcon(risk.riskType);
              return (
                <div
                  key={risk.id}
                  style={{
                    border: '1px solid var(--border-color)',
                    borderLeft: `4px solid ${
                      risk.riskLevel === 'Critical'
                        ? 'var(--danger)'
                        : risk.riskLevel === 'High'
                        ? 'var(--warning)'
                        : risk.riskLevel === 'Medium'
                        ? 'var(--secondary)'
                        : 'var(--accent)'
                    }`,
                    borderRadius: 'var(--radius-md)',
                    padding: '16px 18px',
                    backgroundColor: 'var(--bg-surface)',
                    boxShadow: 'var(--shadow-xs)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div
                        className={`kpi-icon ${
                          risk.riskLevel === 'Critical'
                            ? 'danger'
                            : risk.riskLevel === 'High'
                            ? 'warning'
                            : risk.riskLevel === 'Medium'
                            ? 'info'
                            : 'teal'
                        }`}
                        style={{ width: 32, height: 32, borderRadius: 8 }}
                      >
                        <RiskIcon size={16} />
                      </div>
                      <div>
                        <strong style={{ fontSize: 15 }}>{risk.title}</strong>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{risk.riskType}</div>
                      </div>
                    </div>
                    <StatusBadge status={risk.riskLevel} />
                  </div>

                  <p style={{ margin: '10px 0 8px', color: 'var(--text-secondary)', fontSize: 13.5 }}>
                    <strong>Diagnostic Reason:</strong> {risk.reason}
                  </p>
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12.5,
                      color: 'var(--accent)',
                      backgroundColor: 'var(--accent-soft)',
                      padding: '4px 10px',
                      borderRadius: 6,
                      fontWeight: 500,
                    }}
                  >
                    <strong>Recommended Action:</strong> {risk.recommendedAction}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default RiskAnalysisPage;
