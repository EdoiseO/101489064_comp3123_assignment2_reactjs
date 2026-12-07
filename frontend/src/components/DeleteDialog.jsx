import { useEffect, useRef, useState } from 'react'
import { deleteEmployee, describeError } from '../api/client'
import { fullName, Notice } from './Fields'

export default function DeleteDialog({
  employee,
  onClose,
  onDeleted,
  returnFocus,
}) {
  const ref = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const dialog = ref.current
    const opener = returnFocus || document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (opener?.isConnected) opener.focus()
    }
  }, [returnFocus])
  async function confirm() {
    setBusy(true)
    setError('')
    try {
      await deleteEmployee(employee._id)
      onDeleted(employee)
    } catch (e) {
      setError(describeError(e))
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
      aria-labelledby="delete-title"
    >
      <h2 id="delete-title">Delete employee?</h2>
      <p>
        This will permanently remove <strong>{fullName(employee)}</strong> and
        their profile picture.
      </p>
      <Notice>{error}</Notice>
      <div className="button-row end">
        <button autoFocus onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button className="danger" onClick={confirm} disabled={busy}>
          {busy ? 'Deleting…' : 'Delete employee'}
        </button>
      </div>
    </dialog>
  )
}
