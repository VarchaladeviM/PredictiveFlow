import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const ProtectedRoute = ({ children, allowedRoles = null }) => {
  const { isAuthenticated, loading, user } = useAuth();

  if (loading) {
    return (
      <div className="loading-state" style={{ minHeight: '100vh' }}>
        <div className="spinner" />
        <span>Verifying session...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return (
      <div className="page-content">
        <div className="card" style={{ maxWidth: 520, margin: '48px auto', textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>Access Restricted</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            Your current role (<strong>{user?.role}</strong>) does not have permission to access this module.
          </p>
        </div>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
