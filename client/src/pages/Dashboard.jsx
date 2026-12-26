import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import { formatDate, LoadError } from '../components.jsx'
import { useSession } from '../session.js'

export default function Dashboard() {
  const { handleError } = useSession()
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setError('')
    api.stats().then(setStats, (err) => {
      setError(err.message)
      if (err.status === 401) handleError(err)
    })
  }, [handleError])
  useEffect(load, [load])

  if (error) return <LoadError message={error} onRetry={load} />
  if (!stats) return <p className="loading" role="status">Loading…</p>

  const { totals, byCourse, recent } = stats
  const most = Math.max(1, ...byCourse.map((c) => c.students))

  return (
    <>
      <h1>Dashboard</h1>
      <dl className="totals">
        <div className="lead"><dt>Students</dt><dd>{totals.students}</dd></div>
        <div><dt>Active</dt><dd>{totals.active}</dd></div>
        <div><dt>On leave</dt><dd>{totals.on_leave}</dd></div>
        <div><dt>Graduated</dt><dd>{totals.graduated}</dd></div>
        <div><dt>Average CGPA</dt><dd>{totals.average_cgpa ?? '–'}</dd></div>
      </dl>
      <div className="columns">
        <section>
          <h2>Students by course</h2>
          {byCourse.length === 0 && <p>No courses yet.</p>}
          <ul className="bars">
            {byCourse.map((c) => (
              <li key={c.id}>
                <Link to={`/students?course=${c.id}`} title={c.name}>{c.code}</Link>
                <span className="track"><span style={{ width: `${(c.students / most) * 100}%` }} /></span>
                <b>{c.students}</b>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Latest admissions</h2>
          {recent.length === 0 && <p>No students yet.</p>}
          <ul className="recent">
            {recent.map((s) => (
              <li key={s.id}>
                <span><b>{s.name}</b><small>{s.roll_no}, {s.course_code}</small></span>
                <time dateTime={s.admitted_on}>{formatDate(s.admitted_on)}</time>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
