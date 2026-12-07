import { NavigationMenu } from '@base-ui/react/navigation-menu'
import { Link, useLocation } from 'react-router-dom'

function MenuLink({ to, active, children, className }) {
  return (
    <NavigationMenu.Item>
      <NavigationMenu.Link
        render={<Link to={to} />}
        active={active}
        className={className}
      >
        {children}
      </NavigationMenu.Link>
    </NavigationMenu.Item>
  )
}

export default function AppNavigation({ session, onLogout }) {
  const { pathname } = useLocation()
  return (
    <header className="top">
      <div className={'top-inner' + (session ? ' signed-in' : '')}>
        <NavigationMenu.Root aria-label="Main navigation">
          <NavigationMenu.List className="nav-list">
            {session ? (
              <>
                <MenuLink
                  to="/employees"
                  active={
                    pathname.startsWith('/employees') &&
                    pathname !== '/employees/add'
                  }
                >
                  Directory
                </MenuLink>
                <MenuLink
                  to="/employees/add"
                  active={pathname === '/employees/add'}
                >
                  Add employee
                </MenuLink>
              </>
            ) : (
              <>
                <MenuLink to="/login" active={pathname === '/login'}>
                  Sign in
                </MenuLink>
                <MenuLink
                  to="/signup"
                  active={pathname === '/signup'}
                  className="nav-signup"
                >
                  Create account
                </MenuLink>
              </>
            )}
          </NavigationMenu.List>
        </NavigationMenu.Root>
        {session && (
          <div className="session-controls">
            <span className="account">{session.user.username}</span>
            <button className="text-action" onClick={onLogout}>
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
