import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createDB } from 'mysql-memory-server'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { closePool } from '../src/db.js'
import { students as sample } from '../src/sample-data.js'
import { setupDatabase } from '../src/setup-db.js'

const ADMIN = { email: 'admin@example.com', password: 'correct-horse' }
let db, app, admin, viewer, courses

const newStudent = (extra = {}) => ({
  roll_no: 'T-100', name: 'Test Person', email: 'test@example.com', phone: '+91 98765 43210',
  course_id: courses.find((c) => c.code === 'CSE').id, year: 2, cgpa: 8.5, status: 'active',
  admitted_on: '2025-07-14', ...extra,
})

before(async () => {
  db = await createDB({ version: '8.4.x' })
  process.env.DATABASE_URL = `mysql://${db.username}@127.0.0.1:${db.port}/${db.dbName}`
  process.env.JWT_SECRET = 'a-test-secret-that-is-long-enough-1234'
  await setupDatabase({ adminEmail: ADMIN.email, adminPassword: ADMIN.password })
  app = createApp()
  admin = request.agent(app)
  viewer = request.agent(app)
  await admin.post('/api/auth/login').send(ADMIN).expect(200)
  await viewer.post('/api/auth/demo').expect(200)
  courses = (await admin.get('/api/courses').expect(200)).body
})

after(async () => {
  await closePool()
  await db?.stop()
})

test('everything but signing in needs a session', async () => {
  for (const path of ['/api/students', '/api/students/export.csv', '/api/courses', '/api/stats', '/api/auth/me']) {
    await request(app).get(path).expect(401)
  }
  await request(app).get('/api/students').set('Cookie', 'session=forged').expect(401)
})

test('wrong passwords are refused, and the cookie is protected', async () => {
  await request(app).post('/api/auth/login').send({ ...ADMIN, password: 'nope' }).expect(401)
  await request(app).post('/api/auth/login').send({ email: { a: 1 }, password: 'x' }).expect(400)
  const res = await request(app).post('/api/auth/login').send(ADMIN).expect(200)
  assert.match(res.headers['set-cookie'][0], /HttpOnly; SameSite=Strict/)
})

test('the demo account can read but not change anything', async () => {
  await viewer.get('/api/students').expect(200)
  await viewer.post('/api/students').send(newStudent()).expect(403)
  await viewer.put('/api/students/1').send(newStudent()).expect(403)
  await viewer.delete('/api/students/1').expect(403)
  await viewer.post('/api/courses').send({ code: 'X', name: 'X', years: 3 }).expect(403)
  await viewer.put('/api/courses/1').send({ code: 'X', name: 'X', years: 3 }).expect(403)
  await viewer.delete('/api/courses/1').expect(403)
})

test('create, read, update and delete a student', async () => {
  const { body: created } = await admin.post('/api/students').send(newStudent()).expect(201)
  assert.equal(created.course_code, 'CSE')
  assert.equal(created.cgpa, 8.5)
  assert.equal(created.admitted_on, '2025-07-14')

  const changed = newStudent({ name: 'Renamed', cgpa: null, status: 'on_leave' })
  const { body: updated } = await admin.put(`/api/students/${created.id}`).send(changed).expect(200)
  assert.equal(updated.name, 'Renamed')
  assert.equal(updated.cgpa, null)

  await admin.delete(`/api/students/${created.id}`).expect(204)
  await admin.get(`/api/students/${created.id}`).expect(404)
  await admin.delete(`/api/students/${created.id}`).expect(404)
})

test('bad student details are reported by field', async () => {
  const bad = newStudent({ name: ' ', email: 'x', phone: 'abc', cgpa: 11, admitted_on: '2025-02-30' })
  const { body } = await admin.post('/api/students').send(bad).expect(400)
  assert.deepEqual(Object.keys(body.fields).sort(), ['admitted_on', 'cgpa', 'email', 'name', 'phone'])
  const bca = courses.find((c) => c.code === 'BCA').id
  assert.ok((await admin.post('/api/students').send(newStudent({ course_id: bca, year: 4 })).expect(400)).body.fields.year)
  await admin.post('/api/students').send(newStudent({ course_id: 9999 })).expect(400)
})

test('roll number and email must be unique', async () => {
  const [first] = (await admin.get('/api/students')).body.students
  const roll = await admin.post('/api/students').send(newStudent({ roll_no: first.roll_no })).expect(409)
  assert.ok(roll.body.fields.roll_no)
  const email = await admin.post('/api/students').send(newStudent({ email: first.email })).expect(409)
  assert.ok(email.body.fields.email)
})

test('search, filters, sorting and pages', async () => {
  const list = async (params) => (await admin.get('/api/students').query(params).expect(200)).body
  assert.equal((await list({ search: 'aarav' })).total, 1)
  assert.equal((await list({ search: '%' })).total, 0)
  assert.equal((await list({ search: "' OR 1=1 --" })).total, 0)
  assert.ok((await list({ status: 'graduated' })).students.every((s) => s.status === 'graduated'))

  const top = await list({ sort: 'cgpa', dir: 'desc', limit: 50 })
  assert.equal(top.students[0].name, 'Lakshmi Rao')
  assert.equal(top.total, 24)

  const [one, two] = [await list({ page: 1, limit: 8 }), await list({ page: 2, limit: 8 })]
  assert.equal(one.pages, 3)
  assert.equal(new Set([...one.students, ...two.students].map((s) => s.id)).size, 16)
  await list({ sort: 'password_hash; DROP TABLE users', page: '-4' })
})

test('courses with students cannot be deleted or shortened', async () => {
  const cse = courses.find((c) => c.code === 'CSE')
  await admin.delete(`/api/courses/${cse.id}`).expect(409)
  await admin.put(`/api/courses/${cse.id}`).send({ code: 'CSE', name: 'CS', years: 2 }).expect(409)

  const { body } = await admin.post('/api/courses').send({ code: 'mba', name: 'Business', years: 2 }).expect(201)
  assert.equal(body.code, 'MBA')
  await admin.post('/api/courses').send({ code: 'MBA', name: 'Again', years: 2 }).expect(409)
  await admin.delete(`/api/courses/${body.id}`).expect(204)
})

test('dashboard totals agree with the records', async () => {
  const { body } = await admin.get('/api/stats').expect(200)
  const count = (status) => sample.filter((s) => s.status === status).length
  const marks = sample.map((s) => s.cgpa).filter((cgpa) => cgpa !== null)
  const { average_cgpa, ...counts } = body.totals
  assert.deepEqual(counts, {
    students: sample.length, active: count('active'), on_leave: count('on_leave'), graduated: count('graduated'),
  })
  assert.ok(Math.abs(average_cgpa - marks.reduce((a, b) => a + b, 0) / marks.length) < 0.0051)
  assert.equal(body.byCourse.reduce((sum, c) => sum + c.students, 0), 24)
})

test('CSV export follows the filter and blocks formulas', async () => {
  const { body } = await admin.post('/api/students').send(newStudent({ name: '=1+1' })).expect(201)
  const { text } = await admin.get('/api/students/export.csv').query({ search: 'test@example.com' }).expect(200)
  assert.equal(text.split('\r\n').length, 2)
  assert.ok(text.includes(`"'=1+1"`))
  await admin.delete(`/api/students/${body.id}`).expect(204)
})

test('setting up again keeps the records', async () => {
  const result = await setupDatabase({ adminEmail: ADMIN.email, adminPassword: ADMIN.password })
  assert.equal(result.seeded, false)
})

test('the Netlify function serves the same API', async () => {
  const previous = process.env.NODE_ENV
  const { handler } = await import('../../netlify/functions/api.js')
  const call = (path, extra = {}) =>
    handler({ httpMethod: 'GET', path, headers: { host: 'x' }, queryStringParameters: {}, ...extra }, {})
  assert.equal((await call('/api/health')).statusCode, 200)
  assert.equal((await call('/.netlify/functions/api/students')).statusCode, 401)
  const login = (password, ip) =>
    call('/api/auth/login', {
      httpMethod: 'POST', body: JSON.stringify({ ...ADMIN, password }),
      headers: { host: 'x', 'content-type': 'application/json', 'x-nf-client-connection-ip': ip },
    })
  // 10 wrong tries should block only that ip
  for (let i = 0; i < 10; i++) assert.equal((await login('nope', '203.0.113.9')).statusCode, 401)
  assert.equal((await login(ADMIN.password, '203.0.113.9')).statusCode, 429)
  assert.equal((await login(ADMIN.password, '203.0.113.10')).statusCode, 200)
  if (previous === undefined) delete process.env.NODE_ENV
  else process.env.NODE_ENV = previous
})

test('repeated wrong passwords are blocked', async () => {
  const fresh = createApp()
  for (let i = 0; i < 10; i++) {
    await request(fresh).post('/api/auth/login').send({ ...ADMIN, password: 'nope' }).expect(401)
  }
  await request(fresh).post('/api/auth/login').send(ADMIN).expect(429)
})
