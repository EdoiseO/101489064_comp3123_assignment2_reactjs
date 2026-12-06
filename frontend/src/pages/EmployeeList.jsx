import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { describeError, getEmployees } from '../api/client'
import { Field, fullName, Notice } from '../components/Fields'
import Portrait from '../components/Portrait'
import DeleteDialog from '../components/DeleteDialog'

export default function EmployeeList() {
  const [params, setParams] = useSearchParams(),
    location = useLocation()
  const department = params.get('department') || '',
    position = params.get('position') || ''
  const [draft, setDraft] = useState({ department, position })
  const [rows, setRows] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('')
  const [notice, setNotice] = useState(location.state?.notice || ''),
    [deleting, setDeleting] = useState(null)
  const [version, setVersion] = useState(0)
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
    const query = {}
    for (const [key, value] of Object.entries(draft))
      if (value.trim()) query[key] = value.trim()
    setParams(query)
    setNotice('')
  }
  const filtered = Boolean(department || position)
  return (
    <section className="wrap">
      <div className="page-head">
        <div>
          <h1>Employee directory</h1>
          <p className="intro">
            Manage your team’s profiles and contact details.
          </p>
        </div>
        <Link className="button primary" to="/employees/add">
          <span aria-hidden="true" className="plus">
            +
          </span>
          Add employee
        </Link>
      </div>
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
            <button
              type="button"
              className="text-action"
              onClick={() => {
                setDraft({ department: '', position: '' })
                setParams({})
                setNotice('')
              }}
            >
              Clear
            </button>
          )}
        </div>
      </form>
      <div className="panel directory-panel">
        <div className="panel-head">
          <h2>{filtered ? 'Search results' : 'All employees'}</h2>
          {!loading && !error && (
            <span className="count" aria-live="polite">
              {rows.length} {rows.length === 1 ? 'employee' : 'employees'}
            </span>
          )}
        </div>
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
            <h3>
              {filtered
                ? 'No employees match this search.'
                : 'No employees yet.'}
            </h3>
            {filtered ? (
              <button onClick={() => setParams({})}>Clear search</button>
            ) : (
              <Link to="/employees/add">Add your first employee</Link>
            )}
          </div>
        ) : (
          <table className="employee-table">
            <thead>
              <tr>
                <th scope="col">Employee</th>
                <th scope="col">Position</th>
                <th scope="col">Department</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((employee) => (
                <tr key={employee._id}>
                  <td className="person-cell">
                    <Portrait employee={employee} />
                    <div>
                      <Link
                        className="person-name"
                        to={'/employees/' + employee._id}
                      >
                        {fullName(employee)}
                      </Link>
                      <span className="person-email">{employee.email}</span>
                    </div>
                  </td>
                  <td data-label="Position">{employee.position}</td>
                  <td data-label="Department">
                    <span className="dept">{employee.department}</span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <Link
                        to={'/employees/' + employee._id}
                        aria-label={'View ' + fullName(employee)}
                      >
                        View
                      </Link>
                      <Link
                        to={'/employees/' + employee._id + '/edit'}
                        aria-label={'Edit ' + fullName(employee)}
                      >
                        Edit
                      </Link>
                      <button
                        className="text-danger"
                        aria-label={'Delete ' + fullName(employee)}
                        onClick={() => setDeleting(employee)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {deleting && (
        <DeleteDialog
          employee={deleting}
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
