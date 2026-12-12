import { useState } from 'react';
import { Sun, Moon, Save } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { authService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';

const SettingsPage = () => {
  const { theme, setTheme } = useTheme();
  const { user, refreshProfile } = useAuth();
  const toast = useToast();

  const [prefs, setPrefs] = useState({
    emailAlerts: user?.preferences?.emailAlerts ?? true,
    lowStockDigest: user?.preferences?.lowStockDigest ?? true,
  });
  const [saving, setSaving] = useState(false);

  const handleThemeSelect = async (selectedTheme) => {
    setTheme(selectedTheme);
    try {
      await authService.updateProfile({
        preferences: { ...prefs, theme: selectedTheme },
      });
      await refreshProfile();
      toast.success(`Switched to ${selectedTheme} theme`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authService.updateProfile({
        preferences: { ...prefs, theme },
      });
      await refreshProfile();
      toast.success('Notification preferences saved');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Application Settings</h1>
          <p>Customize interface theme, alert preferences, and view platform configuration.</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Appearance &amp; Theme</h3>
              <p className="card-subtitle">Light theme is default; dark mode is supported across all modules.</p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12 }}>
            <button
              type="button"
              className={`btn ${theme === 'light' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleThemeSelect('light')}
            >
              <Sun size={16} />
              Light Enterprise Theme
            </button>
            <button
              type="button"
              className={`btn ${theme === 'dark' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleThemeSelect('dark')}
            >
              <Moon size={16} />
              Dark Slate Theme
            </button>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Alert &amp; Notification Preferences</h3>
              <p className="card-subtitle">Control automated inventory and forecast risk alerts</p>
            </div>
          </div>

          <form onSubmit={handleSavePrefs} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={prefs.emailAlerts}
                onChange={(e) => setPrefs({ ...prefs, emailAlerts: e.target.checked })}
              />
              <span>Enable critical supply chain &amp; PO status notifications</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={prefs.lowStockDigest}
                onChange={(e) => setPrefs({ ...prefs, lowStockDigest: e.target.checked })}
              />
              <span>Include daily low-stock &amp; reorder threshold alerts</span>
            </label>

            <div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={16} />
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Platform Architecture Summary</h3>
        </div>
        <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          <div><strong>System Name:</strong> PredictiveFlow Enterprise Supply Chain &amp; Inventory Management</div>
          <div><strong>API Endpoint:</strong> {import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}</div>
          <div><strong>Active User Role:</strong> {user?.role}</div>
          <div><strong>Forecasting Engine:</strong> Weighted Moving Average (7/30/90d) + Dampened OLS Linear Regression</div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
