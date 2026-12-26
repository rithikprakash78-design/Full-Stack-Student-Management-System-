import { useState } from 'react'
import { api } from '../api.js'
import { Field } from '../components.jsx'

export default function Login({ onSignIn }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function signIn(request) {
    setBusy(true)
    setError('')
    try {
      onSignIn((await request()).user)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <div className="login-intro">
        <h1>Student Management System</h1>
        <p>Admissions, courses and student records in one place.</p>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          signIn(() => api.login({ email, password }))
        }}
      >
        <h2>Sign in</h2>
        <Field label="Email">
          {(props) => (
            <input {...props} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          )}
        </Field>
        <Field label="Password">
          {(props) => (
            <input {...props} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
        </Field>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <button type="button" disabled={busy} onClick={() => signIn(api.demo)}>Look around the read-only demo</button>
      </form>
    </div>
  )
}
