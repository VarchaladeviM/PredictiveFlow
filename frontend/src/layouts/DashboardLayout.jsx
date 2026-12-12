import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import { notificationService } from '../services/endpoints';

const PAGE_TITLES = {
  '/': 'Executive Supply Chain Dashboard',
  '/products': 'Product Catalog Management',
  '/inventory': 'Inventory & Stock Control',
  '/suppliers': 'Supplier Directory & Performance',
  '/purchase-orders': 'Purchase Order Management',
  '/sales-orders': 'Sales & Order Fulfillment',
  '/warehouses': 'Warehouse & Stock Transfers',
  '/forecasting': 'AI Demand Forecasting',
  '/risk-analysis': 'Supply Chain Risk Intelligence',
  '/reorder-recommendations': 'Smart Reorder Recommendations',
  '/reports': 'Analytics & CSV Reports',
  '/notifications': 'Notification Center',
  '/users': 'User & Access Management',
  '/profile': 'My Profile',
  '/settings': 'Application Settings',
};

const DashboardLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const location = useLocation();

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await notificationService.getAll({ isRead: 'false', limit: 1 });
      setUnreadCount(res.meta?.unreadCount || 0);
    } catch {
      // ignore background poll error
    }
  }, []);

  useEffect(() => {
    fetchUnreadCount();
  }, [location.pathname, fetchUnreadCount]);

  const title = PAGE_TITLES[location.pathname] || 'PredictiveFlow';

  return (
    <div className="app-shell">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        unreadCount={unreadCount}
      />
      <div className="main-area">
        <Navbar
          title={title}
          onMenuClick={() => setSidebarOpen(true)}
          unreadCount={unreadCount}
        />
        <main className="page-content">
          <Outlet context={{ refreshUnreadCount: fetchUnreadCount }} />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
