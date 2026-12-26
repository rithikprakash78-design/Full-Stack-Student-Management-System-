import { useState } from 'react'
import { api } from '../api.js'
import { Dialog, Field, STATUS, useSave } from '../components.jsx'

const today = () => new Date().toLocaleDateString('en-CA') // gives YYYY-MM-DD

export default function StudentForm({ student, courses, onClose, onSaved }) {
  const [form, setForm] = useState({
    roll_no: student.roll_no ?? '',
    name: student.name ?? '',
    email: student.email ?? '',
    phone: student.phone ?? '',
    course_id: student.course_id ?? courses[0].id,
    year: student.year ?? 1,
    cgpa: student.cgpa ?? '',
    status: student.status ?? 'active',
    admitted_on: student.admitted_on ?? today(),
  })
  const { saving, error, fields, submit } = useSave(api.saveStudent, onSaved)
  const years = courses.find((c) => c.id === Number(form.course_id))?.years ?? 4

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value })
  const input = (key, label, extra = {}, wide) => (
    <Field label={label} error={fields[key]} wide={wide}>
      {(props) => <input {...props} value={form[key]} onChange={set(key)} {...extra} />}
    </Field>
  )

  function onSubmit(event) {
    submit(event, {
      ...form,
      id: student.id,
      course_id: Number(form.course_id),
      year: Number(form.year),
      cgpa: form.cgpa === '' ? null : Number(form.cgpa),
    })
  }

  return (
    <Dialog title={student.id ? 'Edit student' : 'Add student'} onClose={onClose}>
      <form onSubmit={onSubmit}>
        <div className="grid">
          {input('name', 'Full name', { required: true, maxLength: 80, autoFocus: true }, true)}
          {input('roll_no', 'Roll number', { required: true, maxLength: 20 })}
          {input('phone', 'Phone', { required: true, type: 'tel', maxLength: 20 })}
          {input('email', 'Email', { required: true, type: 'email', maxLength: 120 }, true)}
          <Field label="Course" error={fields.course_id}>
            {(props) => (
              <select
                {...props}
                value={form.course_id}
                onChange={(e) => {
                  const longest = courses.find((c) => c.id === Number(e.target.value)).years
                  setForm({ ...form, course_id: e.target.value, year: Math.min(form.year, longest) })
                }}
              >
                {courses.map((c) => <option key={c.id} value={c.id}>{c.code}, {c.name}</option>)}
              </select>
            )}
          </Field>
          <Field label="Year" error={fields.year}>
            {(props) => (
              <select {...props} value={form.year} onChange={set('year')}>
                {Array.from({ length: years }, (_, i) => <option key={i} value={i + 1}>Year {i + 1}</option>)}
              </select>
            )}
          </Field>
          {input('cgpa', 'CGPA (optional)', { type: 'number', min: 0, max: 10, step: 0.01, inputMode: 'decimal' })}
          <Field label="Status" error={fields.status}>
            {(props) => (
              <select {...props} value={form.status} onChange={set('status')}>
                {Object.entries(STATUS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>
            )}
          </Field>
          {input('admitted_on', 'Admission date', { required: true, type: 'date' })}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save student'}</button>
        </div>
      </form>
    </Dialog>
  )
}
