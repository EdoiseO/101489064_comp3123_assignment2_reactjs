import { Link } from 'react-router-dom'

export function Pagination(props) {
  return <nav aria-label="Pagination" data-slot="pagination" {...props} />
}
export function PaginationContent(props) {
  return <ul className="page-links" data-slot="pagination-content" {...props} />
}
export function PaginationItem(props) {
  return <li data-slot="pagination-item" {...props} />
}

export function PaginationLink({ to, isActive, children, ...props }) {
  if (!to) {
    return (
      <span role="link" aria-disabled="true" className="page-link" {...props}>
        {children}
      </span>
    )
  }
  return (
    <Link
      to={to}
      aria-current={isActive ? 'page' : undefined}
      data-slot="pagination-link"
      className="page-link"
      preventScrollReset
      {...props}
    >
      {children}
    </Link>
  )
}

export function PaginationPrevious({ text = 'Previous', ...props }) {
  return (
    <PaginationLink aria-label="Go to previous page" {...props}>
      <span aria-hidden="true">‹</span>
      <span className="page-word">{text}</span>
    </PaginationLink>
  )
}
export function PaginationNext({ text = 'Next', ...props }) {
  return (
    <PaginationLink aria-label="Go to next page" {...props}>
      <span className="page-word">{text}</span>
      <span aria-hidden="true">›</span>
    </PaginationLink>
  )
}
export function PaginationEllipsis() {
  return (
    <span
      aria-hidden="true"
      data-slot="pagination-ellipsis"
      className="page-gap"
    >
      …
    </span>
  )
}
