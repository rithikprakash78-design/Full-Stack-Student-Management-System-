import { Router } from 'express'
import { requireAdmin } from './auth.js'
import { query } from './db.js'
import { duplicateError, HttpError } from './errors.js'
import { courseSchema } from './validation.js'

const SELECT = `SELECT c.id, c.code, c.name, c.years, COUNT(s.id) AS students
  FROM courses c LEFT JOIN students s ON s.course_id = c.id`

const DUPLICATES = { code: 'course code' }

async function findCourse(id) {
  const [course] = await query(`${SELECT} WHERE c.id = ? GROUP BY c.id`, [id])
  if (!course) throw new HttpError(404, 'Course not found')
  return course
}

export function courseRoutes() {
  const router = Router()

  router.get('/', async (req, res) => res.json(await query(`${SELECT} GROUP BY c.id ORDER BY c.code`)))

  router.post('/', requireAdmin, async (req, res) => {
    const course = courseSchema.parse(req.body)
    try {
      const { insertId } = await query('INSERT INTO courses (code, name, years) VALUES (?, ?, ?)', [
        course.code,
        course.name,
        course.years,
      ])
      res.status(201).json(await findCourse(insertId))
    } catch (error) {
      throw duplicateError(error, DUPLICATES)
    }
  })

  router.put('/:id', requireAdmin, async (req, res) => {
    const course = courseSchema.parse(req.body)
    await findCourse(req.params.id)
    const [{ highest }] = await query('SELECT MAX(year) AS highest FROM students WHERE course_id = ?', [req.params.id])
    if (highest > course.years) {
      const message = `This course has students in year ${highest}`
      throw new HttpError(409, message, { years: message })
    }
    try {
      await query('UPDATE courses SET code = ?, name = ?, years = ? WHERE id = ?', [
        course.code,
        course.name,
        course.years,
        req.params.id,
      ])
      res.json(await findCourse(req.params.id))
    } catch (error) {
      throw duplicateError(error, DUPLICATES)
    }
  })

  router.delete('/:id', requireAdmin, async (req, res) => {
    const course = await findCourse(req.params.id)
    const inUse = (count) => new HttpError(409, `${course.code} still has ${count} enrolled. Move them first.`)
    if (course.students) throw inUse(`${course.students} student${course.students === 1 ? '' : 's'}`)
    try {
      await query('DELETE FROM courses WHERE id = ?', [course.id])
    } catch (error) {
      if (error.code === 'ER_ROW_IS_REFERENCED_2') throw inUse('students')
      throw error
    }
    res.status(204).end()
  })

  return router
}
