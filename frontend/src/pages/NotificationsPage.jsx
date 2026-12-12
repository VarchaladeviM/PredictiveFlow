import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Bell, CheckCheck, Check, Trash2 } from 'lucide-react';
import { notificationService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/StatusBadge';
import Pagination from '../components/Pagination';
import { formatDateTime } from '../utils/formatters';

const NotificationsPage = () => {
  const toast = useToast();
  const outletContext = useOutletContext();
  const refreshUnreadCount = outletContext?.refreshUnreadCount;

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [readFilter, setReadFilter] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1, unreadCount: 0 });

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationService.getAll({
        type: typeFilter,
        isRead: readFilter,
        page,
        limit: 15,
      });
      setNotifications(res.data || []);
      setMeta(res.meta || { total: 0, totalPages: 1, unreadCount: 0 });
      if (refreshUnreadCount) refreshUnreadCount();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [typeFilter, readFilter, page, refreshUnreadCount]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await notificationService.markAsRead(id);
      toast.success('Notification marked as read');
      loadNotifications();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      toast.success('All notifications marked as read');
      loadNotifications();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDelete = async (id) => {
    try {
      await notificationService.remove(id);
      toast.success('Notification deleted');
      loadNotifications();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Notification Center</h1>
          <p>
            Low stock, out-of-stock, purchase order, supplier delay, and forecast risk alerts ({meta.unreadCount || 0} unread).
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleMarkAllRead}
          disabled={!meta.unreadCount}
        >
          <CheckCheck size={16} />
          Mark All as Read
        </button>
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="filter-group">
            <select
              className="form-control"
              style={{ width: 210 }}
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Alert Types</option>
              <option value="LOW_STOCK">Low Stock Alerts</option>
              <option value="OUT_OF_STOCK">Out-of-Stock Alerts</option>
              <option value="PO_UPDATE">Purchase Order Updates</option>
              <option value="SUPPLIER_DELAY">Supplier Delay Alerts</option>
              <option value="FORECAST_RISK">Forecast Risk Alerts</option>
            </select>
            <select
              className="form-control"
              style={{ width: 170 }}
              value={readFilter}
              onChange={(e) => {
                setReadFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="false">Unread Only</option>
              <option value="true">Read Only</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <span>Loading notifications...</span>
          </div>
        ) : notifications.length === 0 ? (
          <div className="empty-state">
            <Bell size={34} strokeWidth={1.5} />
            <h4>No Notifications</h4>
            <p>You are all caught up.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {notifications.map((n) => (
              <div
                key={n._id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 14,
                  padding: '14px 16px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-color)',
                  backgroundColor: n.isRead ? 'var(--bg-surface)' : 'var(--bg-subtle)',
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                    {!n.isRead && (
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 999,
                          backgroundColor: 'var(--secondary)',
                        }}
                      />
                    )}
                    <strong style={{ fontSize: 14 }}>{n.title}</strong>
                    <StatusBadge status={n.severity} />
                    <span className="badge badge-neutral">{n.type}</span>
                  </div>
                  <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>{n.message}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    {formatDateTime(n.createdAt)}
                  </div>
                </div>
                <div className="table-actions">
                  {!n.isRead && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleMarkRead(n._id)}
                    >
                      <Check size={14} />
                      Mark Read
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDelete(n._id)}
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <Pagination
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
};

export default NotificationsPage;
