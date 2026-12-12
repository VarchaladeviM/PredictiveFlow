import { Inbox } from 'lucide-react';
import Pagination from './Pagination';

const DataTable = ({
  columns,
  data,
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your filters or create a new entry.',
  rowKey = (row) => row._id || row.id,
  pagination = null,
}) => {
  if (loading) {
    return (
      <div className="table-wrap">
        <div className="loading-state">
          <div className="spinner" />
          <span>Loading data...</span>
        </div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="table-wrap">
        <div className="empty-state">
          <Inbox size={36} strokeWidth={1.5} />
          <h4>{emptyTitle}</h4>
          <p style={{ margin: 0 }}>{emptyDescription}</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key} style={col.headerStyle}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, idx) => (
              <tr key={rowKey(row, idx)}>
                {columns.map((col) => (
                  <td key={col.key} style={col.cellStyle}>
                    {col.render ? col.render(row, idx) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pagination && <Pagination {...pagination} />}
    </>
  );
};

export default DataTable;
