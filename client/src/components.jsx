import { useEffect, useId, useRef, useState } from 'react'

export const STATUS = { active: 'Active', on_leave: 'On leave', graduated: 'Graduated' }

export const formatDate = (value) =>
  new Date(value + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

// popup using the html dialog tag
export function Dialog({ title, onClose, children }) {
  const ref = useRef(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  )
}

export function Field({ label, error, children, wide }) {
  const id = useId()
  return (
    <div className={wide ? 'field wide' : 'field'}>
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? id + '-error' : undefined })}
      {error && <small id={id + '-error'} className="error">{error}</small>}
    </div>
  )
}

// common save logic for student and course forms
export function useSave(save, onSaved) {
  const [state, setState] = useState({ saving: false, error: '', fields: {} })
  async function submit(event, values) {
    event.preventDefault()
    setState({ saving: true, error: '', fields: {} })
    try {
      const saved = await save(values)
      onSaved(saved)
    } catch (error) {
      setState({ saving: false, error: error.message, fields: error.fields ?? {} })
    }
  }
  return { ...state, submit }
}

export function ConfirmDelete({ name, onDelete, onClose, onDeleted }) {
  const { saving, error, submit } = useSave(onDelete, onDeleted)
  return (
    <Dialog title={`Delete ${name}?`} onClose={onClose}>
      <form onSubmit={submit}>
        <p>This cannot be undone.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="danger" disabled={saving}>{saving ? 'Deleting…' : 'Delete'}</button>
        </div>
      </form>
    </Dialog>
  )
}

export function LoadError({ message, onRetry }) {
  return (
    <div className="empty" role="alert">
      <p>{message}</p>
      <button onClick={onRetry}>Try again</button>
    </div>
  )
}
