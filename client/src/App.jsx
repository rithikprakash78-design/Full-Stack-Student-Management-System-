import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { api } from './api.js'
import Courses from './pages/Courses.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Login from './pages/Login.jsx'
import Students from './pages/Students.jsx'
import { Session } from './session.js'

export default function App() {
  const [user, setUser] = useState(undefined) // undefined = still checking, null = not logged in
  const [toast, setToast] = useState(null)

  useEffect(() => {
    api.me().then(
      (data) => setUser(data.user),
      () => setUser(null),
    )
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  const notify = useCallback((message) => setToast({ message }), [])
  const handleError = useCallback((error) => {
    if (error.status === 401) setUser(null)
    setToast({ message: error.message, bad: true })
  }, [])

  const session = useMemo(
    () => ({ user, isAdmin: user?.role === 'admin', notify, handleError }),
    [user, notify, handleError],
  )

  async function signOut() {
    try {
      await api.logout()
      setUser(null)
    } catch (error) {
      handleError(error)
    }
  }

  if (user === undefined) return <p className="loading" role="status">Loading…</p>

  return (
    <Session.Provider value={session}>
      {user ? (
        <div className="app">
          <header className="topbar">
            <strong className="brand">Student Management</strong>
            <nav aria-label="Main">
              <NavLink to="/" end>Dashboard</NavLink>
              <NavLink to="/students">Students</NavLink>
              <NavLink to="/courses">Courses</NavLink>
            </nav>
            <div className="who">
              <span>{user.name}</span>
              <button onClick={signOut}>Sign out</button>
            </div>
          </header>
          {!session.isAdmin && <p className="notice">You are viewing the demo. Records are read-only.</p>}
          <main>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/students" element={<Students />} />
              <Route path="/courses" element={<Courses />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      ) : (
        <Login onSignIn={setUser} />
      )}
      <div className="toasts" role="status">
        {toast && <p className={toast.bad ? 'toast bad' : 'toast'}>{toast.message}</p>}
      </div>
    </Session.Provider>
  )
}
