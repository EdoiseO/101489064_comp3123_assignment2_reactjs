import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
  PaginationEllipsis,
} from './ui/Pagination'

export const pageSizes = [2, 5, 10, 25]
export const defaultPageSize = 5

// Show both ends and the current page's neighbours, even in a large directory.
function pageNumbers(current, last) {
  const pages = [
    ...new Set([1, 2, current - 1, current, current + 1, last - 1, last]),
  ]
    .filter((n) => n >= 1 && n <= last)
    .sort((a, b) => a - b)
  return pages.flatMap((n, i) => {
    const gap = n - pages[i - 1]
    if (gap === 2) return [n - 1, n]
    if (gap > 2) return [null, n]
    return [n]
  })
}

export default function EmployeePagination({
  count,
  page,
  pageSize,
  pageCount,
  locationFor,
  onResize,
}) {
  return (
    <div className="table-footer">
      <span className="count" role="status">
        {count} {count === 1 ? 'employee' : 'employees'}
      </span>
      <div className="page-tools">
        <label className="page-size">
          Rows per page
          <select
            value={pageSize}
            onChange={(e) => onResize(Number(e.target.value))}
          >
            {pageSizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <Pagination aria-label="Employee pages">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious to={page > 1 && locationFor(page - 1)} />
            </PaginationItem>
            {pageNumbers(page, pageCount).map((n, i) => (
              <PaginationItem key={n ?? 'gap-' + i}>
                {n === null ? (
                  <PaginationEllipsis />
                ) : (
                  <PaginationLink
                    to={locationFor(n)}
                    isActive={page === n}
                    aria-label={'Go to page ' + n}
                  >
                    {n}
                  </PaginationLink>
                )}
              </PaginationItem>
            ))}
            <PaginationItem>
              <PaginationNext to={page < pageCount && locationFor(page + 1)} />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    </div>
  )
}
