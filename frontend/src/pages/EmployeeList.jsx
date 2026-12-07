import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import useRouteNotice from '../useRouteNotice'
import { describeError, getEmployees } from '../api/client'
import { Field, fullName, Notice } from '../components/Fields'
import EmployeeTable from '../components/EmployeeTable'
import DeleteDialog from '../components/DeleteDialog'

export default function EmployeeList() {
  const [params, setParams] = useSearchParams()
  const department = params.get('department') || '',
    position = params.get('position') || ''
  const [draft, setDraft] = useState({ department, position })
  const [rows, setRows] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('')
  const [notice, setNotice] = useRouteNotice()
  const [deleting, setDeleting] = useState(null)
  const [version, setVersion] = useState(0)
  const deleteTrigger = useRef(null)
  useEffect(() => {
    setDraft({ department, position })
  }, [department, position])
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    getEmployees({ department, position }, controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) setRows(list)
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setError(describeError(e))
          setRows([])
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [department, position, version])
  function search(e) {
    e.preventDefault()
    const query = new URLSearchParams()
    if (params.has('size')) query.set('size', params.get('size'))
    for (const [key, value] of Object.entries(draft))
      if (value.trim()) query.set(key, value.trim())
    setParams(query)
    setNotice('')
  }
  function clearSearch() {
    setDraft({ department: '', position: '' })
    setParams(params.has('size') ? { size: params.get('size') } : {})
    setNotice('')
  }
  const filtered = Boolean(department || position)
  return (
    <section className="wrap">
      <h1>COMP 3123 Employee Directory</h1>
      <Notice kind="success">{notice}</Notice>
      <form className="filters" onSubmit={search} aria-label="Search employees">
        <Field
          label="Department"
          maxLength="100"
          placeholder="Any department"
          value={draft.department}
          onChange={(e) => setDraft({ ...draft, department: e.target.value })}
        />
        <Field
          label="Position"
          maxLength="100"
          placeholder="Any position"
          value={draft.position}
          onChange={(e) => setDraft({ ...draft, position: e.target.value })}
        />
        <div className="filter-actions">
          <button className="secondary">Search</button>
          {(filtered || draft.department || draft.position) && (
            <button type="button" className="text-action" onClick={clearSearch}>
              Clear
            </button>
          )}
        </div>
      </form>
      <div className="panel directory-panel">
        {loading ? (
          <p className="empty" role="status">
            Loading employees…
          </p>
        ) : error ? (
          <div className="empty">
            <Notice>{error}</Notice>
            <button onClick={() => setVersion((v) => v + 1)}>Try again</button>
          </div>
        ) : !rows.length ? (
          <div className="empty">
            <span className="sr-only" role="status">
              0 employees
            </span>
            <h2>
              {filtered
                ? 'No employees match this search.'
                : 'No employees yet.'}
            </h2>
            {filtered ? (
              <button onClick={clearSearch}>Clear search</button>
            ) : (
              <Link to="/employees/add">Add your first employee</Link>
            )}
          </div>
        ) : (
          <EmployeeTable
            rows={rows}
            onDelete={(employee, trigger) => {
              deleteTrigger.current = trigger
              setDeleting(employee)
            }}
          />
        )}
      </div>
      {deleting && (
        <DeleteDialog
          employee={deleting}
          returnFocus={deleteTrigger.current}
          onClose={() => setDeleting(null)}
          onDeleted={(employee) => {
            setDeleting(null)
            setNotice(fullName(employee) + ' was deleted.')
            setVersion((v) => v + 1)
          }}
        />
      )}
    </section>
  )
}
