import { useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Menu } from '@base-ui/react/menu'
import {
  useTable,
  tableFeatures,
  rowSortingFeature,
  createSortedRowModel,
  sortFn_text,
  rowPaginationFeature,
  createPaginatedRowModel,
} from '@tanstack/react-table'
import { fullName } from './Fields'
import Portrait from './Portrait'
import EmployeePagination, {
  defaultPageSize,
  pageSizes,
} from './EmployeePagination'
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from './ui/Table'

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { text: sortFn_text },
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
})

function RowActions({ person, onDelete }) {
  const trigger = useRef(null)
  const url = '/employees/' + person._id
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        ref={trigger}
        className="menu-trigger"
        aria-label={'Actions for ' + fullName(person)}
      >
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <circle cx="5" cy="12" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="19" cy="12" r="1.7" />
        </svg>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={4} className="menu-positioner">
          <Menu.Popup
            className="row-menu"
            aria-label={'Actions for ' + fullName(person)}
          >
            <Menu.Item render={<Link to={url} />}>View details</Menu.Item>
            <Menu.Item render={<Link to={url + '/edit'} />}>
              Edit employee
            </Menu.Item>
            <Menu.Separator className="menu-rule" />
            <Menu.Item
              className="menu-delete"
              onClick={() => onDelete(person, trigger.current)}
            >
              Delete employee
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

const columns = [
  {
    id: 'name',
    header: 'Employee',
    accessorFn: fullName,
    sortFn: 'text',
    cell: ({ row }) => (
      <>
        <Portrait employee={row.original} />
        <div>
          <Link className="person-name" to={'/employees/' + row.id}>
            {fullName(row.original)}
          </Link>
          <span className="person-email">{row.original.email}</span>
        </div>
      </>
    ),
  },
  { accessorKey: 'position', header: 'Position', sortFn: 'text' },
  { accessorKey: 'department', header: 'Department', sortFn: 'text' },
  {
    id: 'actions',
    header: 'Actions',
    enableSorting: false,
    cell: ({ row, table }) => (
      <RowActions
        person={row.original}
        onDelete={table.options.meta.onDelete}
      />
    ),
  },
]

export default function EmployeeTable({ rows, onDelete }) {
  const [params, setParams] = useSearchParams()
  const size = Number(params.get('size'))
  const pageSize = pageSizes.includes(size) ? size : defaultPageSize
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const requested = Number(params.get('page'))
  const page = Math.min(
    pageCount,
    Math.max(1, Number.isSafeInteger(requested) ? requested : 1)
  )
  const table = useTable({
    features,
    data: rows,
    columns,
    getRowId: (person) => person._id,
    state: { pagination: { pageIndex: page - 1, pageSize } },
    autoResetPageIndex: false,
    meta: { onDelete },
  })

  function locationFor(nextPage, nextSize = pageSize) {
    const next = new URLSearchParams(params)
    if (nextPage === 1) next.delete('page')
    else next.set('page', String(nextPage))
    if (nextSize === defaultPageSize) next.delete('size')
    else next.set('size', String(nextSize))
    return { pathname: '/employees', search: next.toString() }
  }

  // Normalize deep links when a search or deletion leaves fewer pages.
  useEffect(() => {
    const next = new URLSearchParams(params)
    if (
      params.has('page') &&
      (page === 1 || params.get('page') !== String(page))
    ) {
      if (page === 1) next.delete('page')
      else next.set('page', String(page))
    }
    if (next.toString() !== params.toString())
      setParams(next, { replace: true })
  }, [params, page, setParams])

  return (
    <>
      <Table className="employee-table" aria-label="Employees">
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map(({ id, column }) => {
                const direction = column.getIsSorted()
                return (
                  <TableHead
                    key={id}
                    aria-sort={
                      direction
                        ? direction === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : undefined
                    }
                  >
                    {column.getCanSort() ? (
                      <button
                        type="button"
                        className="sort-button"
                        aria-label={
                          'Sort by ' + column.columnDef.header.toLowerCase()
                        }
                        onClick={() => {
                          column.toggleSorting(direction === 'asc')
                          if (page !== 1) setParams(locationFor(1).search)
                        }}
                      >
                        {column.columnDef.header}
                        <span aria-hidden="true">
                          {direction === 'asc'
                            ? '↑'
                            : direction === 'desc'
                              ? '↓'
                              : '↕'}
                        </span>
                      </button>
                    ) : (
                      <span className="sr-only">{column.columnDef.header}</span>
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id}>
              {row.getAllCells().map((cell) => (
                <TableCell
                  key={cell.id}
                  className={
                    cell.column.id === 'name'
                      ? 'person-cell'
                      : cell.column.id === 'actions'
                        ? 'action-cell'
                        : undefined
                  }
                >
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <EmployeePagination
        count={rows.length}
        page={page}
        pageCount={pageCount}
        pageSize={pageSize}
        locationFor={locationFor}
        onResize={(next) => setParams(locationFor(1, next).search)}
      />
    </>
  )
}
