import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import {
  Lock,
  Mail,
  User,
  ShieldCheck,
  TrendingUp,
  Boxes,
  Truck,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import logo from '../assets/logo.svg';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractErrorMessage } from '../services/api';

const LoginPage = () => {
  const { isAuthenticated, login, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', department: 'Operations' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email: form.email, password: form.password });
        toast.success('Welcome back to PredictiveFlow');
      } else {
        await register(form);
        toast.success('Staff account created successfully');
      }
      navigate('/', { replace: true });
    } catch (err) {
      const msg = extractErrorMessage(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = (email, password) => {
    setMode('login');
    setForm((prev) => ({ ...prev, email, password }));
    setError('');
  };

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <div className="auth-hero-grid" />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 42 }}>
            <img src={logo} alt="PredictiveFlow" width={40} height={40} />
            <div>
              <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.025em' }}>
                PredictiveFlow
              </div>
              <div style={{ fontSize: 12.5, color: '#94a3b8' }}>
                Supply Chain &amp; Inventory Intelligence
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '5px 12px',
              borderRadius: 999,
              backgroundColor: 'rgba(13, 148, 136, 0.16)',
              border: '1px solid rgba(20, 184, 166, 0.35)',
              color: '#5eead4',
              fontSize: 12,
              fontWeight: 600,
              marginBottom: 18,
            }}
          >
            <CheckCircle2 size={14} />
            Enterprise MERN Control Tower
          </div>

          <h1
            style={{
              fontSize: 34,
              fontWeight: 800,
              lineHeight: 1.15,
              letterSpacing: '-0.035em',
              margin: '0 0 16px',
              maxWidth: 520,
            }}
          >
            Operational clarity from warehouse floor to demand forecast.
          </h1>
          <p style={{ color: '#94a3b8', fontSize: 15, lineHeight: 1.65, maxWidth: 490, margin: 0 }}>
            Unify multi-warehouse inventory, supplier performance scoring, order workflows, and statistical moving-average demand forecasting in one platform.
          </p>

          {/* Architectural Preview Card */}
          <div className="auth-preview-card">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 600, color: '#cbd5e1', letterSpacing: '0.03em' }}>
                PREDICTIVE ENGINE TELEMETRY
              </span>
              <span
                style={{
                  fontSize: 11,
                  color: '#34d399',
                  backgroundColor: 'rgba(16, 185, 129, 0.14)',
                  padding: '2px 8px',
                  borderRadius: 999,
                  fontWeight: 600,
                }}
              >
                7 / 30 / 90-Day Horizon
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
              <div style={{ background: 'rgba(255,255,255,0.04)', padding: '10px 12px', borderRadius: 10 }}>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>Forecast Engine</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginTop: 2 }}>
                  WMA + OLS
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.04)', padding: '10px 12px', borderRadius: 10 }}>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>Stock Guard</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginTop: 2 }}>
                  Zero-Oversell
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.04)', padding: '10px 12px', borderRadius: 10 }}>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>Access Control</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginTop: 2 }}>
                  JWT + RBAC
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gap: 14, marginTop: 26, maxWidth: 470 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <TrendingUp size={18} color="#14b8a6" style={{ marginTop: 2, flexShrink: 0 }} />
              <div style={{ fontSize: 13.5, color: '#cbd5e1' }}>
                <strong>Real Time-Series Forecasting:</strong> Computed directly from historical MongoDB sales with backtesting metrics.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <Boxes size={18} color="#60a5fa" style={{ marginTop: 2, flexShrink: 0 }} />
              <div style={{ fontSize: 13.5, color: '#cbd5e1' }}>
                <strong>Multi-Warehouse Ledger:</strong> Every receipt, sale, adjustment, and transfer logged atomically.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <Truck size={18} color="#14b8a6" style={{ marginTop: 2, flexShrink: 0 }} />
              <div style={{ fontSize: 13.5, color: '#cbd5e1' }}>
                <strong>Risk &amp; Reorder Automation:</strong> Proactive stockout warnings and 1-click PO generation.
              </div>
            </div>
          </div>
        </div>

        <div style={{ position: 'relative', zIndex: 1, fontSize: 12, color: '#64748b' }}>
          PredictiveFlow Enterprise Platform &middot; MongoDB &middot; Express &middot; React &middot; Node.js
        </div>
      </div>

      <div className="auth-form-pane">
        <div className="auth-card">
          <div className="segmented-tabs" style={{ width: '100%', marginBottom: 22 }}>
            <button
              type="button"
              className={`segmented-tab ${mode === 'login' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`segmented-tab ${mode === 'register' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Register Staff
            </button>
          </div>

          <div style={{ marginBottom: 20 }}>
            <h2 style={{ margin: '0 0 5px', fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>
              {mode === 'login' ? 'Welcome back' : 'Create Staff Account'}
            </h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13.5 }}>
              {mode === 'login'
                ? 'Sign in with your PredictiveFlow workspace credentials.'
                : 'Self-registered accounts receive Staff access.'}
            </p>
          </div>

          {error && (
            <div
              style={{
                backgroundColor: 'var(--danger-bg)',
                color: 'var(--danger-text)',
                border: '1px solid var(--danger-border)',
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                fontSize: 13,
                marginBottom: 16,
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {mode === 'register' && (
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <div style={{ position: 'relative' }}>
                  <User
                    size={16}
                    style={{
                      position: 'absolute',
                      left: 11,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }}
                  />
                  <input
                    type="text"
                    className="form-control"
                    style={{ paddingLeft: 35 }}
                    placeholder="Alex Morgan"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Work Email</label>
              <div style={{ position: 'relative' }}>
                <Mail
                  size={16}
                  style={{
                    position: 'absolute',
                    left: 11,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  type="email"
                  className="form-control"
                  style={{ paddingLeft: 35 }}
                  placeholder="name@predictiveflow.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  style={{
                    position: 'absolute',
                    left: 11,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  type="password"
                  className="form-control"
                  style={{ paddingLeft: 35 }}
                  placeholder="Minimum 6 characters"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                  minLength={6}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ marginTop: 6, padding: '10px 14px', fontWeight: 600 }}
            >
              <ShieldCheck size={17} />
              {submitting ? 'Authenticating...' : mode === 'login' ? 'Sign In to Workspace' : 'Create Staff Account'}
              <ArrowRight size={15} />
            </button>
          </form>

          <div style={{ marginTop: 24, paddingTop: 18, borderTop: '1px solid var(--border-color)' }}>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--text-muted)',
                marginBottom: 10,
              }}
            >
              Quick Demo Access (Click to Fill)
            </div>
            <div className="demo-role-grid">
              <button
                type="button"
                className="demo-role-btn"
                onClick={() => fillDemoAccount('admin@predictiveflow.com', 'Admin@123')}
              >
                <div style={{ fontWeight: 700, fontSize: 12.5 }}>Admin</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Full Control</div>
              </button>
              <button
                type="button"
                className="demo-role-btn"
                onClick={() => fillDemoAccount('manager@predictiveflow.com', 'Manager@123')}
              >
                <div style={{ fontWeight: 700, fontSize: 12.5 }}>Manager</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Operations</div>
              </button>
              <button
                type="button"
                className="demo-role-btn"
                onClick={() => fillDemoAccount('staff@predictiveflow.com', 'Staff@123')}
              >
                <div style={{ fontWeight: 700, fontSize: 12.5 }}>Staff</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Fulfillment</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
