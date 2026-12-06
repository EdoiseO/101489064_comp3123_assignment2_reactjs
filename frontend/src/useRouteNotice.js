import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

export default function useRouteNotice() {
  const { pathname, search, hash, state } = useLocation()
  const navigate = useNavigate()
  const [notice, setNotice] = useState(state?.notice || '')

  useEffect(() => {
    if (!state?.notice) return
    const { notice: message, ...rest } = state
    setNotice(message)
    navigate(
      { pathname, search, hash },
      { replace: true, state: rest, preventScrollReset: true }
    )
  }, [pathname, search, hash, state, navigate])
  return [notice, setNotice]
}
