import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { describeError, saveEmployee } from '../api/client'
import { Field, fullName, Notice } from './Fields'
import Portrait from './Portrait'
import Input from './ui/Input'

const blank = {
  first_name: '',
  last_name: '',
  email: '',
  position: '',
  department: '',
  salary: '',
  date_of_joining: '',
}
const labels = {
  first_name: 'First name',
  last_name: 'Last name',
  email: 'Work email',
  position: 'Position',
  department: 'Department',
  salary: 'Annual salary (CAD)',
  date_of_joining: 'Start date',
}
function errorsFor(values) {
  const errors = {}
  for (const [name, value] of Object.entries(values)) {
    if (!String(value).trim())
      errors[name] = 'Enter ' + labels[name].toLowerCase() + '.'
  }
  for (const key of ['first_name', 'last_name', 'position', 'department']) {
    if (values[key].trim().length > 100)
      errors[key] = 'Use 100 characters or fewer.'
  }
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()))
    errors.email = 'Enter a valid email address.'
  if (
    values.salary &&
    !(Number(values.salary) >= 0.01 && Number(values.salary) <= 1e9)
  )
    errors.salary = 'Enter an amount from $0.01 to $1 billion.'
  if (
    values.date_of_joining &&
    !/^\d{4}-\d{2}-\d{2}$/.test(values.date_of_joining)
  )
    errors.date_of_joining = 'Enter a valid calendar date.'
  return errors
}

export default function EmployeeForm({ employee }) {
  const navigate = useNavigate(),
    fileInput = useRef(null)
  const [values, setValues] = useState(() =>
    employee
      ? Object.fromEntries(
          Object.keys(blank).map((k) => [
            k,
            k === 'date_of_joining'
              ? employee[k].slice(0, 10)
              : String(employee[k]),
          ])
        )
      : { ...blank }
  )
  const [file, setFile] = useState(null),
    [preview, setPreview] = useState(''),
    [fileError, setFileError] = useState('')
  const [errors, setErrors] = useState({}),
    [problem, setProblem] = useState(''),
    [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!file) {
      setPreview('')
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  function selectFile(picture) {
    setFile(null)
    setFileError('')
    if (!picture) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(picture.type))
      return setFileError('Choose a JPEG, PNG or WebP image.')
    if (picture.size > 2 * 1024 * 1024)
      return setFileError('The profile picture must be 2 MB or smaller.')
    setFile(picture)
  }
  async function submit(event) {
    event.preventDefault()
    const issues = errorsFor(values)
    setErrors(issues)
    setProblem('')
    const firstInvalid = Object.keys(issues)[0]
    if (firstInvalid || fileError) {
      const input = firstInvalid
        ? event.currentTarget.elements.namedItem(firstInvalid)
        : fileInput.current
      input?.focus()
      return
    }
    setBusy(true)
    try {
      const saved = await saveEmployee(employee?._id, values, file)
      navigate('/employees/' + saved._id, {
        replace: true,
        state: {
          notice:
            fullName(saved) + (employee ? ' was updated.' : ' was added.'),
        },
      })
    } catch (e) {
      setProblem(describeError(e))
      setBusy(false)
    }
  }
  const bind = (key) => ({
    label: labels[key],
    name: key,
    value: values[key],
    error: errors[key],
    required: true,
    onChange: (event) => {
      const next = { ...values, [key]: event.target.value }
      setValues(next)
      if (errors[key])
        setErrors((previous) => ({ ...previous, [key]: errorsFor(next)[key] }))
    },
  })
  const cancel = employee ? '/employees/' + employee._id : '/employees'
  return (
    <section className="wrap narrow employee-form-page">
      <Link className="back-link" to="/employees">
        ← Employee directory
      </Link>
      <h1>{employee ? 'Edit employee' : 'Add employee'}</h1>
      <form className="panel record-form" noValidate onSubmit={submit}>
        <section
          className="form-section picture-section"
          aria-labelledby="photo-title"
        >
          <h2 id="photo-title">
            Profile picture <span className="optional">Optional</span>
          </h2>
          <div className="photo-control">
            {preview ? (
              <img
                className="portrait large"
                src={preview}
                alt="Selected picture preview"
              />
            ) : (
              <Portrait
                employee={employee || values}
                large
                label={
                  employee?.profile_picture
                    ? 'Current profile picture'
                    : 'No picture selected'
                }
              />
            )}
            <div className="file-field">
              <label className="sr-only" htmlFor="picture">
                Choose a picture
              </label>
              <Input
                className="file-input"
                id="picture"
                type="file"
                ref={fileInput}
                aria-invalid={fileError ? true : undefined}
                aria-describedby={
                  fileError ? 'picture-help picture-error' : 'picture-help'
                }
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => selectFile(e.target.files[0])}
              />
              <small id="picture-help" className="muted">
                JPEG, PNG or WebP, up to 2 MB.
              </small>
              {(file || fileError) && (
                <button
                  type="button"
                  className="text-action remove-file"
                  onClick={() => {
                    fileInput.current.value = ''
                    selectFile(null)
                  }}
                >
                  Clear selection
                </button>
              )}
            </div>
          </div>
          <Notice id="picture-error">{fileError}</Notice>
        </section>
        <section className="form-section" aria-labelledby="contact-title">
          <h2 id="contact-title">Personal details</h2>
          <div className="form-grid">
            <Field {...bind('first_name')} maxLength={100} />
            <Field {...bind('last_name')} maxLength={100} />
            <div className="wide-field">
              <Field {...bind('email')} type="email" maxLength={254} />
            </div>
          </div>
        </section>
        <section className="form-section" aria-labelledby="employment-title">
          <h2 id="employment-title">Employment</h2>
          <div className="form-grid">
            <Field {...bind('department')} maxLength={100} />
            <Field {...bind('position')} maxLength={100} />
            <Field
              {...bind('salary')}
              type="number"
              step="0.01"
              min="0.01"
              max="1000000000"
            />
            <Field {...bind('date_of_joining')} type="date" />
          </div>
        </section>
        <Notice>{problem}</Notice>
        <div className="form-footer">
          <Link className="button" to={cancel}>
            Cancel
          </Link>
          <button className="primary" disabled={busy}>
            {busy ? 'Saving…' : employee ? 'Save changes' : 'Add employee'}
          </button>
        </div>
      </form>
    </section>
  )
}
