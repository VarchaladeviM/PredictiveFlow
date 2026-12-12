import { ChevronLeft, ChevronRight } from 'lucide-react';

const Pagination = ({ page, totalPages, total, onPageChange }) => {
  if (!totalPages || totalPages <= 1) {
    return total ? (
      <div className="pagination">
        <span>Showing {total} {total === 1 ? 'record' : 'records'}</span>
      </div>
    ) : null;
  }

  return (
    <div className="pagination">
      <span>
        Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} total records)
      </span>
      <div className="pagination-controls">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        >
          <ChevronLeft size={15} />
          Prev
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
        >
          Next
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
