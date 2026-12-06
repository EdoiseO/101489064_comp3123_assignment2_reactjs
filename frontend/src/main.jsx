import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BrowserRouter,
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { useSession, clearSession } from './api/session'
import AuthPage from './pages/AuthPage'
import EmployeeList from './pages/EmployeeList'
import {
  AddEmployee,
  EmployeeDetails,
  EditEmployee,
} from './pages/EmployeeRecord'
import './styles.css'

function Layout() {
  const session = useSession()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const main = useRef(null)
  const previousPath = useRef(pathname)
  useEffect(() => {
    if (previousPath.current !== pathname)
      main.current?.focus({ preventScroll: true })
    previousPath.current = pathname
  }, [pathname])
  function logout() {
    clearSession()
    navigate('/login', { replace: true, state: { notice: 'You signed out.' } })
  }
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <div className="top-inner">
          <Link
            className="brand"
            aria-label="Roster home"
            to={session ? '/employees' : '/login'}
          >
            <span className="brand-mark" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            Roster
          </Link>
          <nav aria-label="Main navigation">
            {session ? (
              <>
                <Link to="/employees" className="dir-link">
                  Directory
                </Link>
                <span className="account">{session.user.username}</span>
                <button className="text-action" onClick={logout}>
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/login">Sign in</Link>
                <Link to="/signup" className="nav-signup">
                  Create account
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main" ref={main} tabIndex="-1">
        <Outlet />
      </main>
    </>
  )
}
function Private() {
  const session = useSession(),
    location = useLocation()
  return session ? (
    <Outlet key={session.user.username} />
  ) : (
    <Navigate
      to="/login"
      replace
      state={{ returnTo: location.pathname + location.search }}
    />
  )
}
function App() {
  const session = useSession()
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route
          index
          element={<Navigate to={session ? '/employees' : '/login'} replace />}
        />
        <Route
          path="login"
          element={
            session ? (
              <Navigate to="/employees" replace />
            ) : (
              <AuthPage key="login" />
            )
          }
        />
        <Route
          path="signup"
          element={
            session ? (
              <Navigate to="/employees" replace />
            ) : (
              <AuthPage key="signup" registering />
            )
          }
        />
        <Route element={<Private />}>
          <Route path="employees" element={<EmployeeList />} />
          <Route path="employees/add" element={<AddEmployee />} />
          <Route path="employees/:id" element={<EmployeeDetails />} />
          <Route path="employees/:id/edit" element={<EditEmployee />} />
        </Route>
        <Route
          path="*"
          element={
            <section className="wrap narrow">
              <h1>Page not found</h1>
              <Link to="/">Return to Roster</Link>
            </section>
          }
        />
      </Route>
    </Routes>
  )
}
createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>
)
