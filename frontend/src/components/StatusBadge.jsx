import { getStatusBadgeClass } from '../utils/formatters';

const StatusBadge = ({ status, showDot = true }) => {
  return (
    <span className={getStatusBadgeClass(status)}>
      {showDot && <span className="badge-dot" />}
      {status}
    </span>
  );
};

export default StatusBadge;
