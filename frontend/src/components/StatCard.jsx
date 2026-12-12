const StatCard = ({ title, value, meta, icon: Icon, variant = 'info', badge = null }) => {
  return (
    <div className="kpi-card">
      <div className="kpi-card-top">
        <span className="kpi-label">{title}</span>
        {Icon && (
          <div className={`kpi-icon ${variant}`}>
            <Icon size={18} strokeWidth={2} />
          </div>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <div className="kpi-value">{value}</div>
        {badge}
      </div>
      {meta && <div className="kpi-meta">{meta}</div>}
    </div>
  );
};

export default StatCard;
