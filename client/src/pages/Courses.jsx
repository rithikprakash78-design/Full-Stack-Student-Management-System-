import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import { ConfirmDelete, Dialog, Field, LoadError, useSave } from '../components.jsx'
import { useSession } from '../session.js'

function CourseForm({ course, onClose, onSaved }) {
  const [form, setForm] = useState({ code: course.code ?? '', name: course.name ?? '', years: course.years ?? 4 })
  const { saving, error, fields, submit } = useSave(api.saveCourse, onSaved)
  const input = (key, label, extra) => (
    <Field label={label} error={fields[key]} wide={key === 'name'}>
      {(props) => <input {...props} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...extra} />}
    </Field>
  )
  return (
    <Dialog title={course.id ? 'Edit course' : 'Add course'} onClose={onClose}>
      <form onSubmit={(event) => submit(event, { ...form, id: course.id, years: Number(form.years) })}>
        <div className="grid">
          {input('name', 'Course name', { maxLength: 100, autoFocus: true })}
          {input('code', 'Code', { maxLength: 12 })}
          {input('years', 'Length in years', { type: 'number', min: 1, max: 6 })}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save course'}</button>
        </div>
      </form>
    </Dialog>
  )
}

export default function Courses() {
  const { isAdmin, notify, handleError } = useSession()
  const [courses, setCourses] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)

  const load = useCallback(() => {
    setError('')
    api.listCourses().then(setCourses, (err) => {
      setError(err.message)
      if (err.status === 401) handleError(err)
    })
  }, [handleError])
  useEffect(load, [load])

  const finish = (message) => {
    setEditing(null)
    setDeleting(null)
    load()
    notify(message)
  }

  if (error) return <LoadError message={error} onRetry={load} />
  if (!courses) return <p className="loading" role="status">Loading…</p>

  return (
    <>
      <div className="heading">
        <h1>Courses</h1>
        {isAdmin && <button className="primary" onClick={() => setEditing({})}>Add course</button>}
      </div>
      {courses.length === 0 && <div className="empty"><p>No courses yet.</p></div>}
      <ul className="courses">
        {courses.map((c) => (
          <li key={c.id}>
            <h2>{c.code}</h2>
            <p>{c.name}</p>
            <p><Link to={`/students?course=${c.id}`}>{c.students} {c.students === 1 ? 'student' : 'students'}</Link>, {c.years}-year course</p>
            {isAdmin && (
              <div className="row-actions">
                <button aria-label={`Edit ${c.code}`} onClick={() => setEditing(c)}>Edit</button>
                <button aria-label={`Delete ${c.code}`} onClick={() => setDeleting(c)}>Delete</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing && <CourseForm course={editing} onClose={() => setEditing(null)} onSaved={(c) => finish(`${c.code} saved`)} />}
      {deleting && (
        <ConfirmDelete
          name={deleting.code}
          onClose={() => setDeleting(null)}
          onDelete={() => api.deleteCourse(deleting.id)}
          onDeleted={() => finish(`${deleting.code} deleted`)}
        />
      )}
    </>
  )
}
