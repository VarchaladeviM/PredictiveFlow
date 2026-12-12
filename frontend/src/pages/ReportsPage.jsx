import { useCallback, useEffect, useState } from 'react';
import { Download, BarChart3 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { reportService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useToast } from '../hooks/useToast';
import StatCard from '../components/StatCard';
import DataTable from '../components/DataTable';

const REPORT_TYPES = [
  { id: 'inventory', label: 'Inventory Valuation' },
  { id: 'sales', label: 'Sales Performance' },
  { id: 'suppliers', label: 'Supplier Performance' },
  { id: 'purchases', label: 'Purchase Orders' },
  { id: 'movements', label: 'Stock Movements' },
  { id: 'forecasts', label: 'Demand Forecasts' },
];

const ReportsPage = () => {
  const toast = useToast();
  const [reportType, setReportType] = useState('inventory');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reportService.getReport({ type: reportType, startDate, endDate });
      setReport(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [reportType, startDate, endDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await reportService.exportCsv({ type: reportType, startDate, endDate });
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `predictiveflow-${reportType}-report.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Exported ${reportType} report to CSV`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const columns = (report?.columns || []).map((colLabel, idx) => {
    const firstRow = report?.rows?.[0];
    const rowKeys = firstRow ? Object.keys(firstRow) : [];
    const key = rowKeys[idx] || colLabel;
    return {
      key,
      label: colLabel,
      render: (row) => row[key],
    };
  });

  const summaryEntries = Object.entries(report?.summary || {});

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Reports &amp; Analytics</h1>
          <p>Cross-module operational analytics with date filtering and instant CSV export.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={handleExportCsv} disabled={exporting}>
          <Download size={16} />
          {exporting ? 'Exporting...' : 'Export CSV'}
        </button>
      </div>

      {/* Report Type Segmented Selector */}
      <div style={{ marginBottom: 16, overflowX: 'auto' }}>
        <div className="segmented-tabs">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.id}
              type="button"
              className={`segmented-tab ${reportType === rt.id ? 'active' : ''}`}
              onClick={() => setReportType(rt.id)}
            >
              <BarChart3 size={14} />
              {rt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Date Range Filters */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <div className="filter-group">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label className="form-label" style={{ whiteSpace: 'nowrap' }}>Start Date</label>
              <input
                type="date"
                className="form-control"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label className="form-label" style={{ whiteSpace: 'nowrap' }}>End Date</label>
              <input
                type="date"
                className="form-control"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            {(startDate || endDate) && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
              >
                Clear Dates
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      {summaryEntries.length > 0 && (
        <div className="kpi-grid">
          {summaryEntries.map(([key, val]) => (
            <StatCard
              key={key}
              title={key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())}
              value={typeof val === 'number' ? val.toLocaleString() : String(val)}
              variant="info"
            />
          ))}
        </div>
      )}

      {/* Visualization Chart */}
      {report?.chartData?.length > 0 && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">
            <h3 className="card-title">Report Distribution Chart</h3>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={report.chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-color)',
                    borderRadius: 10,
                    boxShadow: 'var(--shadow-md)',
                  }}
                />
                <Bar dataKey="value" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Data Table */}
      <div className="card">
        <DataTable
          columns={columns}
          data={report?.rows || []}
          loading={loading}
          rowKey={(_, idx) => idx}
        />
      </div>
    </div>
  );
};

export default ReportsPage;
