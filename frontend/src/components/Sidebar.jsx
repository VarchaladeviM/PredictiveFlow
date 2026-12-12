import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Boxes,
  Truck,
  ClipboardList,
  ShoppingCart,
  Warehouse,
  TrendingUp,
  ShieldAlert,
  Sparkles,
  BarChart3,
  Bell,
  Users,
  UserCircle,
  Settings,
  X,
} from 'lucide-react';
import logo from '../assets/logo.svg';
import { useAuth } from '../hooks/useAuth';

const getInitials = (name = '') => {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'PF';
};

const Sidebar = ({ isOpen, onClose, unreadCount = 0 }) => {
  const { hasRole, user } = useAuth();

  const sections = [
    {
      label: 'Operations',
      items: [
        { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/products', label: 'Products', icon: Package },
        { to: '/inventory', label: 'Inventory', icon: Boxes },
        { to: '/warehouses', label: 'Warehouses', icon: Warehouse },
      ],
    },
    {
      label: 'Procurement & Sales',
      items: [
        { to: '/suppliers', label: 'Suppliers', icon: Truck },
        { to: '/purchase-orders', label: 'Purchase Orders', icon: ClipboardList },
        { to: '/sales-orders', label: 'Sales Orders', icon: ShoppingCart },
      ],
    },
    {
      label: 'Predictive Intelligence',
      items: [
        { to: '/forecasting', label: 'Demand Forecasting', icon: TrendingUp },
        { to: '/risk-analysis', label: 'Risk Analysis', icon: ShieldAlert },
        { to: '/reorder-recommendations', label: 'Smart Reorder', icon: Sparkles },
        ...(hasRole('Admin', 'Manager')
          ? [{ to: '/reports', label: 'Reports & Export', icon: BarChart3 }]
          : []),
      ],
    },
    {
      label: 'System',
      items: [
        { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
        ...(hasRole('Admin') ? [{ to: '/users', label: 'User Management', icon: Users }] : []),
        { to: '/profile', label: 'Profile', icon: UserCircle },
        { to: '/settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  return (
    <>
      <div className={`sidebar-overlay ${isOpen ? 'open' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="sidebar-brand-logo">
            <img src={logo} alt="PredictiveFlow Logo" width={34} height={34} />
            <div>
              <span className="sidebar-brand-title">PredictiveFlow</span>
              <span className="sidebar-brand-sub">Supply Chain Intelligence</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm mobile-menu-btn"
            onClick={onClose}
            style={{ color: '#cbd5e1' }}
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {sections.map((section) => (
            <div key={section.label}>
              <div className="sidebar-section-label">{section.label}</div>
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onClose}
                    className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={17} strokeWidth={1.9} />
                    <span>{item.label}</span>
                    {item.badge > 0 && <span className="sidebar-badge">{item.badge}</span>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="avatar-circle">{getInitials(user?.name)}</div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontWeight: 600,
                fontSize: 13,
                color: '#f8fafc',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {user?.name}
            </div>
            <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
              {user?.role} &middot; {user?.department || 'Operations'}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
