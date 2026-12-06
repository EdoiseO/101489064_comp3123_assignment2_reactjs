import { useEffect, useState } from 'react'
import { getPicture } from '../api/client'

export default function Portrait({ employee, large = false, label }) {
  const [image, setImage] = useState(null)
  const path = employee.profile_picture
  useEffect(() => {
    if (!path) {
      setImage(null)
      return
    }
    const controller = new AbortController()
    let url
    getPicture(path, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return
        url = URL.createObjectURL(blob)
        setImage({ path, url })
      })
      .catch(() => {
        if (!controller.signal.aborted) setImage(null)
      })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [path])
  const initials =
    (employee.first_name?.[0] || '') + (employee.last_name?.[0] || '')
  const tone = (employee.first_name?.charCodeAt(0) || 0) % 4
  return (
    <span
      className={'portrait tone-' + tone + (large ? ' large' : '')}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
    >
      {path && image?.path === path ? (
        <img src={image.url} alt="" />
      ) : (
        <span aria-hidden="true">{initials || '?'}</span>
      )}
    </span>
  )
}
