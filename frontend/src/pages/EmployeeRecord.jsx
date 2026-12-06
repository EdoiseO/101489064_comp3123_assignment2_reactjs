import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import useRouteNotice from '../useRouteNotice'
import { describeError, getEmployee } from '../api/client'
import EmployeeForm from '../components/EmployeeForm'
import Portrait from '../components/Portrait'
import DeleteDialog from '../components/DeleteDialog'
import { dateLabel, fullName, Notice, salaryLabel } from '../components/Fields'

function LoadRecord({ children }) {
  const { id } = useParams()
  const [record, setRecord] = useState(null)
  const [failure, setFailure] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    setRecord(null)
    setFailure(null)
    getEmployee(id, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setRecord(data)
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setFailure({ id, text: describeError(e) })
      })
    return () => controller.abort()
  }, [id])
  if (failure?.id === id)
    return (
      <section className="wrap narrow">
        <Link className="back-link" to="/employees">
          ← Employee directory
        </Link>
        <h1>Employee unavailable</h1>
        <Notice>{failure.text}</Notice>
      </section>
    )
  if (record?._id !== id.toLowerCase())
    return (
      <p className="wrap" role="status">
        Loading employee…
      </p>
    )
  return children(record)
}
export function AddEmployee() {
  return <EmployeeForm />
}
export function EditEmployee() {
  return (
    <LoadRecord>
      {(person) => <EmployeeForm key={person._id} employee={person} />}
    </LoadRecord>
  )
}
export function EmployeeDetails() {
  const navigate = useNavigate()
  const [notice] = useRouteNotice()
  const [deleting, setDeleting] = useState(false)
  return (
    <LoadRecord>
      {(person) => (
        <section className="wrap narrow">
          <Link className="back-link" to="/employees">
            ← Employee directory
          </Link>
          <Notice kind="success">{notice}</Notice>
          <div className="panel profile">
            <div className="profile-header">
              <div className="profile-lead">
                <Portrait employee={person} large />
                <div>
                  <h1>{fullName(person)}</h1>
                  <p className="intro">{person.position}</p>
                </div>
              </div>
              <Link
                className="button primary"
                to={'/employees/' + person._id + '/edit'}
              >
                Edit employee
              </Link>
            </div>
            <h2>Employee information</h2>
            <dl className="data-grid">
              {[
                ['Work email', person.email],
                ['Department', person.department],
                ['Position', person.position],
                ['Annual salary (CAD)', salaryLabel(person.salary)],
                ['Start date', dateLabel(person.date_of_joining)],
                ['Employee ID', <code>{person._id}</code>],
                ['Created', dateLabel(person.created_at)],
                ['Last updated', dateLabel(person.updated_at)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <div className="form-footer">
              <button className="text-danger" onClick={() => setDeleting(true)}>
                Delete employee
              </button>
            </div>
          </div>
          {deleting && (
            <DeleteDialog
              employee={person}
              onClose={() => setDeleting(false)}
              onDeleted={() =>
                navigate('/employees', {
                  replace: true,
                  state: { notice: fullName(person) + ' was deleted.' },
                })
              }
            />
          )}
        </section>
      )}
    </LoadRecord>
  )
}
