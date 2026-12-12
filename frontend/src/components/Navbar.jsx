import { useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, Moon, Sun, ChevronRight } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';

const getInitials = (name = '') => {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'PF';
};

const Navbar = ({ title, onMenuClick, unreadCount = 0 }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="icon-btn mobile-menu-btn"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
        >
          <Menu size={18} />
        </button>
        <div>
          <div className="topbar-breadcrumb">
            <span>PredictiveFlow</span>
            <ChevronRight size={13} />
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{title}</span>
          </div>
        </div>
      </div>

      <div className="topbar-right">
        <div className="live-pill" title="Connected to MongoDB REST API">
          <span className="live-dot" />
          <span>Live Telemetry</span>
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={toggleTheme}
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          aria-label="Toggle theme"
        >
          {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={() => navigate('/notifications')}
          title="Notification Center"
          aria-label="Notifications"
        >
          <Bell size={17} />
          {unreadCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: -4,
                right: -4,
                backgroundColor: 'var(--danger)',
                color: '#fff',
                fontSize: 10,
                fontWeight: 700,
                minWidth: 17,
                height: 17,
                borderRadius: 999,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0 4px',
                border: '2px solid var(--bg-surface)',
              }}
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => navigate('/profile')}
          title="My Profile"
          style={{ padding: '4px 10px 4px 5px', gap: 8 }}
        >
          <span className="avatar-circle sm">{getInitials(user?.name)}</span>
          <span style={{ fontWeight: 600 }}>{user?.name?.split(' ')[0]}</span>
          <span className="badge badge-info" style={{ padding: '1px 7px', fontSize: 11 }}>
            {user?.role}
          </span>
        </button>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={handleLogout}
          title="Sign Out"
        >
          <LogOut size={15} />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
};

export default Navbar;
