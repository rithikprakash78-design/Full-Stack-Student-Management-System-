// all backend calls are kept in this file
async function send(method, path, body) {
  let response
  try {
    response = await fetch('/api' + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.')
  }
  if (response.status === 204) return null
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    const error = new Error(data?.error ?? 'The server is not responding. Try again shortly.')
    error.status = response.status
    error.fields = data?.fields ?? {}
    throw error
  }
  return data
}

const queryString = (params) =>
  new URLSearchParams(Object.entries(params).filter(([, value]) => value !== '' && value != null)).toString()

export const api = {
  me: () => send('GET', '/auth/me'),
  login: (details) => send('POST', '/auth/login', details),
  demo: () => send('POST', '/auth/demo'),
  logout: () => send('POST', '/auth/logout'),

  stats: () => send('GET', '/stats'),

  listStudents: (params) => send('GET', '/students?' + queryString(params)),
  saveStudent: ({ id, ...student }) => (id ? send('PUT', `/students/${id}`, student) : send('POST', '/students', student)),
  deleteStudent: (id) => send('DELETE', `/students/${id}`),
  exportUrl: (params) => '/api/students/export.csv?' + queryString(params),

  listCourses: () => send('GET', '/courses'),
  saveCourse: ({ id, ...course }) => (id ? send('PUT', `/courses/${id}`, course) : send('POST', '/courses', course)),
  deleteCourse: (id) => send('DELETE', `/courses/${id}`),
}
