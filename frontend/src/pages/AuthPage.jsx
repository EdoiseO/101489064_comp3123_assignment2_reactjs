import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { describeError, login, signup } from '../api/client'
import { saveSession } from '../api/session'
import useRouteNotice from '../useRouteNotice'
import { Field, Notice } from '../components/Fields'

export default function AuthPage({ registering = false }) {
  const location = useLocation(),
    navigate = useNavigate()
  const [values, setValues] = useState({
    username: location.state?.username || '',
    email: '',
    password: '',
  })
  const [errors, setErrors] = useState({}),
    [problem, setProblem] = useState(''),
    [busy, setBusy] = useState(false)
  const [routeNotice] = useRouteNotice()
  const notice = sessionStorage.getItem('roster.expired')
    ? 'Your session ended. Sign in again to continue.'
    : routeNotice
  const bind = (key) => ({
    name: key,
    value: values[key],
    error: errors[key],
    onChange: (e) => {
      setValues({ ...values, [key]: e.target.value })
      if (errors[key])
        setErrors((previous) => ({ ...previous, [key]: undefined }))
    },
  })
  async function submit(event) {
    event.preventDefault()
    const issues = {},
      name = values.username.trim(),
      email = values.email.trim()
    if (!name)
      issues.username = registering
        ? 'Enter a username.'
        : 'Enter your username or email.'
    if (
      !registering &&
      name.includes('@') &&
      (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(name) || name.length > 254)
    )
      issues.username = 'Enter a valid email address.'
    if (
      name &&
      (registering || !name.includes('@')) &&
      !/^[a-z0-9_-]{3,30}$/i.test(name)
    )
      issues.username = 'Use 3–30 letters, numbers, hyphens or underscores.'
    if (
      registering &&
      (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    )
      issues.email = 'Enter a valid email address.'
    if (!values.password) issues.password = 'Enter your password.'
    const passwordBytes = new TextEncoder().encode(values.password).length
    if (passwordBytes > 72)
      issues.password = 'Use a password of 72 bytes or fewer.'
    if (
      registering &&
      (values.password.length < 8 ||
        passwordBytes > 72 ||
        !/[A-Z]/.test(values.password) ||
        !/[a-z]/.test(values.password) ||
        !/\d/.test(values.password))
    ) {
      issues.password =
        'Use at least 8 characters with an uppercase letter, a lowercase letter and a number (72 bytes maximum).'
    }
    setErrors(issues)
    setProblem('')
    const firstInvalid = Object.keys(issues)[0]
    if (firstInvalid) {
      event.currentTarget.elements.namedItem(firstInvalid)?.focus()
      return
    }
    setBusy(true)
    try {
      if (registering) {
        await signup({ username: name, email, password: values.password })
        sessionStorage.removeItem('roster.expired')
        navigate('/login', {
          replace: true,
          state: {
            notice: 'Account created. Sign in to open your directory.',
            username: name,
          },
        })
      } else {
        const data = await login({
          [name.includes('@') ? 'email' : 'username']: name,
          password: values.password,
        })
        saveSession(data)
        const destination = location.state?.returnTo
        navigate(
          destination?.startsWith('/employees') ? destination : '/employees',
          { replace: true }
        )
      }
    } catch (e) {
      setProblem(describeError(e))
      setBusy(false)
    }
  }
  return (
    <section className="auth-shell">
      <div className="auth-art" aria-hidden="true">
        <div className="art-sun" />
        <div className="art-band one" />
        <div className="art-band two" />
        <div className="art-band three" />
      </div>
      <div className="auth-body">
        <h1>{registering ? 'Create an account' : 'Sign in'}</h1>
        <p className="intro">
          {registering
            ? 'Create a private employee directory for your team.'
            : 'Open your employee directory.'}
        </p>
        <Notice kind="success">{notice}</Notice>
        <Notice>{problem}</Notice>
        <form onSubmit={submit} noValidate>
          <Field
            label={registering ? 'Username' : 'Username or email'}
            autoComplete="username"
            autoCapitalize="none"
            required
            {...bind('username')}
          />
          {registering && (
            <Field
              label="Email"
              type="email"
              autoComplete="email"
              required
              {...bind('email')}
            />
          )}
          <Field
            label="Password"
            type="password"
            autoComplete={registering ? 'new-password' : 'current-password'}
            required
            hint={
              registering
                ? 'At least 8 characters, including uppercase, lowercase and a number.'
                : null
            }
            {...bind('password')}
          />
          <button className="primary full" disabled={busy}>
            {busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">
          {registering ? 'Already have an account? ' : 'New to Roster? '}
          <Link to={registering ? '/login' : '/signup'}>
            {registering ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </div>
    </section>
  )
}
