import { useId } from 'react'
import Input from './ui/Input'

export function Field({ label, error, hint, ...props }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Input
        {...props}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? id + '-note' : undefined}
      />
      {(error || hint) && (
        <small id={id + '-note'} className={error ? 'field-error' : 'muted'}>
          {error || hint}
        </small>
      )}
    </div>
  )
}

export function Notice({ children, kind = 'error', id }) {
  if (!children) return null
  return (
    <div
      className={'notice ' + kind}
      id={id}
      role={kind === 'error' ? 'alert' : 'status'}
    >
      {children}
    </div>
  )
}

export const dateLabel = (value) =>
  new Intl.DateTimeFormat('en-CA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value))
export const salaryLabel = (value) =>
  new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(
    value
  )
export const fullName = (employee) =>
  employee.first_name + ' ' + employee.last_name
