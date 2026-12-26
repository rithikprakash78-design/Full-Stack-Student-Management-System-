import { Router } from 'express'
import { requireAdmin } from './auth.js'
import { query } from './db.js'
import { duplicateError, HttpError } from './errors.js'
import { listSchema, studentSchema } from './validation.js'

const SELECT = `SELECT s.id, s.roll_no, s.name, s.email, s.phone, s.course_id, s.year, s.cgpa, s.status, s.admitted_on,
    c.code AS course_code, c.name AS course_name
  FROM students s JOIN courses c ON c.id = s.course_id`

// only these columns can be used for sorting
const SORT_COLUMNS = {
  name: 's.name',
  roll_no: 's.roll_no',
  course: 'c.code',
  year: 's.year',
  cgpa: 's.cgpa',
  admitted_on: 's.admitted_on',
}

const DUPLICATES = { roll_no: 'roll number', email: 'email' }

function buildFilter({ search, course, year, status }) {
  const where = []
  const params = []
  if (search) {
    const like = `%${search.replace(/[\\%_]/g, '\\$&')}%`
    where.push('(s.name LIKE ? OR s.roll_no LIKE ? OR s.email LIKE ? OR s.phone LIKE ?)')
    params.push(like, like, like, like)
  }
  if (course) where.push('s.course_id = ?') && params.push(course)
  if (year) where.push('s.year = ?') && params.push(year)
  if (status) where.push('s.status = ?') && params.push(status)
  return { where: where.length ? ` WHERE ${where.join(' AND ')}` : '', params }
}

const orderBy = ({ sort, dir }) => ` ORDER BY ${SORT_COLUMNS[sort]} ${dir === 'desc' ? 'DESC' : 'ASC'}, s.id`

// values starting with = can run as a formula in excel, so add a quote
function csvCell(value) {
  let cell = String(value ?? '')
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`
  return `"${cell.replaceAll('"', '""')}"`
}

async function findStudent(id) {
  const [student] = await query(`${SELECT} WHERE s.id = ?`, [id])
  if (!student) throw new HttpError(404, 'Student not found')
  return student
}

async function checkCourse({ course_id, year }) {
  const [course] = await query('SELECT code, years FROM courses WHERE id = ?', [course_id])
  if (!course) throw new HttpError(400, 'Check the highlighted fields', { course_id: 'Choose a course' })
  if (year > course.years) {
    throw new HttpError(400, 'Check the highlighted fields', { year: `${course.code} lasts ${course.years} years` })
  }
}

const values = (s) => [s.roll_no, s.name, s.email, s.phone, s.course_id, s.year, s.cgpa, s.status, s.admitted_on]

export function studentRoutes() {
  const router = Router()

  router.get('/', async (req, res) => {
    const options = listSchema.parse(req.query)
    const { where, params } = buildFilter(options)
    const [[{ total }], students] = await Promise.all([
      query(`SELECT COUNT(*) AS total FROM students s${where}`, params),
      query(`${SELECT}${where}${orderBy(options)} LIMIT ? OFFSET ?`, [
        ...params,
        options.limit,
        (options.page - 1) * options.limit,
      ]),
    ])
    res.json({ students, total, page: options.page, pages: Math.max(1, Math.ceil(total / options.limit)) })
  })

  router.get('/export.csv', async (req, res) => {
    const options = listSchema.parse(req.query)
    const { where, params } = buildFilter(options)
    const students = await query(`${SELECT}${where}${orderBy(options)}`, params)
    const columns = ['roll_no', 'name', 'email', 'phone', 'course_code', 'year', 'cgpa', 'status', 'admitted_on']
    const lines = [columns.join(','), ...students.map((s) => columns.map((c) => csvCell(s[c])).join(','))]
    res.attachment('students.csv').type('text/csv').send('\uFEFF' + lines.join('\r\n'))
  })

  router.get('/:id', async (req, res) => res.json(await findStudent(req.params.id)))

  router.post('/', requireAdmin, async (req, res) => {
    const student = studentSchema.parse(req.body)
    await checkCourse(student)
    try {
      const { insertId } = await query(
        `INSERT INTO students (roll_no, name, email, phone, course_id, year, cgpa, status, admitted_on)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        values(student),
      )
      res.status(201).json(await findStudent(insertId))
    } catch (error) {
      throw duplicateError(error, DUPLICATES)
    }
  })

  router.put('/:id', requireAdmin, async (req, res) => {
    const student = studentSchema.parse(req.body)
    await findStudent(req.params.id)
    await checkCourse(student)
    try {
      await query(
        `UPDATE students SET roll_no = ?, name = ?, email = ?, phone = ?, course_id = ?, year = ?, cgpa = ?, status = ?,
           admitted_on = ? WHERE id = ?`,
        [...values(student), req.params.id],
      )
      res.json(await findStudent(req.params.id))
    } catch (error) {
      throw duplicateError(error, DUPLICATES)
    }
  })

  router.delete('/:id', requireAdmin, async (req, res) => {
    const { affectedRows } = await query('DELETE FROM students WHERE id = ?', [req.params.id])
    if (!affectedRows) throw new HttpError(404, 'Student not found')
    res.status(204).end()
  })

  return router
}
