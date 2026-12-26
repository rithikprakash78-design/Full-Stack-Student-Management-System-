import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import { ConfirmDelete, formatDate, LoadError, STATUS } from '../components.jsx'
import { useSession } from '../session.js'
import StudentForm from './StudentForm.jsx'

const COLUMNS = [
  ['name', 'Name'],
  ['roll_no', 'Roll no.'],
  ['course', 'Course'],
  ['year', 'Year'],
  ['cgpa', 'CGPA'],
  ['admitted_on', 'Admitted'],
]
const FILTERS = ['search', 'course', 'year', 'status']

export default function Students() {
  const { isAdmin, notify, handleError } = useSession()
  // filters are stored in the url so they stay after refresh
  const [params, setParams] = useSearchParams()
  const [typed, setTyped] = useState(params.get('search') ?? '')
  const [courses, setCourses] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [editing, setEditing] = useState(null) // {} means adding a new student
  const [deleting, setDeleting] = useState(null)

  const change = useCallback(
    (changes) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          if (!('page' in changes)) next.delete('page')
          for (const [key, value] of Object.entries(changes)) value ? next.set(key, value) : next.delete(key)
          return next
        },
        { replace: true },
      ),
    [setParams],
  )

  // wait 300ms after typing, then search
  useEffect(() => {
    if (typed.trim() === (params.get('search') ?? '')) return
    const timer = setTimeout(() => change({ search: typed.trim() }), 300)
    return () => clearTimeout(timer)
  }, [typed, params, change])

  useEffect(() => {
    api.listCourses().then(setCourses, handleError)
  }, [handleError])

  const queryText = params.toString()
  useEffect(() => {
    let current = true // to ignore old responses
    setError('')
    api.listStudents(Object.fromEntries(new URLSearchParams(queryText))).then(
      (data) => {
        if (!current) return
        if (data.page > data.pages) change({ page: data.pages })
        else setResult(data)
      },
      (err) => {
        if (!current) return
        setError(err.message)
        if (err.status === 401) handleError(err)
      },
    )
    return () => {
      current = false
    }
  }, [queryText, reload, change, handleError])

  const sort = params.get('sort') ?? 'name'
  const dir = params.get('dir') ?? 'asc'
  const filtered = FILTERS.some((key) => params.get(key))
  const exportUrl = api.exportUrl(Object.fromEntries(params))

  const finish = (message) => {
    setEditing(null)
    setDeleting(null)
    setReload((n) => n + 1)
    notify(message)
  }

  const filter = (key, label, options) => (
    <select aria-label={label} value={params.get(key) ?? ''} onChange={(e) => change({ [key]: e.target.value })}>
      <option value="">{label}</option>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  )

  return (
    <>
      <div className="heading">
        <h1>Students</h1>
        {exportUrl && <a className="button" href={exportUrl}>Export CSV</a>}
        {isAdmin && <button className="primary" onClick={() => setEditing({})} disabled={!courses.length}>Add student</button>}
      </div>

      <div className="filters" role="search">
        <input
          type="search"
          aria-label="Search students"
          placeholder="Search name, roll number, email or phone"
          maxLength={80}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        {filter('course', 'All courses', courses.map((c) => [c.id, c.code]))}
        {filter('year', 'All years', [1, 2, 3, 4, 5, 6].map((y) => [y, `Year ${y}`]))}
        {filter('status', 'Any status', Object.entries(STATUS))}
      </div>

      {error ? (
        <LoadError message={error} onRetry={() => setReload((n) => n + 1)} />
      ) : !result ? (
        <p className="loading" role="status">Loading…</p>
      ) : result.total === 0 ? (
        <div className="empty">
          <p>{filtered ? 'No students match these filters.' : 'No students yet.'}</p>
          {filtered && (
            <button onClick={() => { setTyped(''); change({ search: '', course: '', year: '', status: '' }) }}>Clear filters</button>
          )}
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {COLUMNS.map(([key, label]) => (
                    <th key={key} aria-sort={sort === key ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                      <button onClick={() => change({ sort: key, dir: sort === key && dir === 'asc' ? 'desc' : 'asc' })}>
                        {label} <span aria-hidden="true">{sort === key ? (dir === 'asc' ? '↑' : '↓') : ''}</span>
                      </button>
                    </th>
                  ))}
                  <th>Status</th>
                  {isAdmin && <th><span className="hidden">Actions</span></th>}
                </tr>
              </thead>
              <tbody>
                {result.students.map((s) => (
                  <tr key={s.id}>
                    <td className="name"><b>{s.name}</b><small>{s.email}</small></td>
                    <td data-label="Roll no.">{s.roll_no}</td>
                    <td data-label="Course" title={s.course_name}>{s.course_code}</td>
                    <td data-label="Year">{s.year}</td>
                    <td data-label="CGPA">{s.cgpa == null ? '–' : s.cgpa.toFixed(2)}</td>
                    <td data-label="Admitted">{formatDate(s.admitted_on)}</td>
                    <td data-label="Status"><span className={`status ${s.status}`}>{STATUS[s.status]}</span></td>
                    {isAdmin && (
                      <td className="row-actions">
                        <button aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}>Edit</button>
                        <button aria-label={`Delete ${s.name}`} onClick={() => setDeleting(s)}>Delete</button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pages">
            <span>{result.total} {result.total === 1 ? 'student' : 'students'}, page {result.page} of {result.pages}</span>
            <button disabled={result.page <= 1} onClick={() => change({ page: result.page - 1 })}>Previous</button>
            <button disabled={result.page >= result.pages} onClick={() => change({ page: result.page + 1 })}>Next</button>
          </div>
        </>
      )}

      {editing && (
        <StudentForm
          student={editing}
          courses={courses}
          onClose={() => setEditing(null)}
          onSaved={(saved) => finish(`${saved.name} saved`)}
        />
      )}
      {deleting && (
        <ConfirmDelete
          name={deleting.name}
          onClose={() => setDeleting(null)}
          onDelete={() => api.deleteStudent(deleting.id)}
          onDeleted={() => finish(`${deleting.name} deleted`)}
        />
      )}
    </>
  )
}
