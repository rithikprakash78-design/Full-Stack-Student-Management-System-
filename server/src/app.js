import { existsSync } from 'node:fs'
import path from 'node:path'
import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import { authRoutes, requireLogin } from './auth.js'
import { courseRoutes } from './courses.js'
import { query } from './db.js'
import { errorHandler, HttpError } from './errors.js'
import { studentRoutes } from './students.js'

export function createApp({ clientDir } = {}) {
  const app = express()

  // needed to get the correct user ip when hosted
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1)

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        },
      },
    }),
  )
  app.use(express.json({ limit: '20kb' }))
  app.use(cookieParser())

  app.get('/api/health', async (req, res) => {
    await query('SELECT 1')
    res.json({ ok: true })
  })
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.use('/api/auth', authRoutes())
  app.use('/api/students', requireLogin, studentRoutes())
  app.use('/api/courses', requireLogin, courseRoutes())
  app.get('/api/stats', requireLogin, async (req, res) => {
    const [[totals], byCourse, recent] = await Promise.all([
      query(`SELECT COUNT(*) AS students, COALESCE(SUM(status = 'active'), 0) AS active,
          COALESCE(SUM(status = 'on_leave'), 0) AS on_leave, COALESCE(SUM(status = 'graduated'), 0) AS graduated,
          ROUND(AVG(cgpa), 2) AS average_cgpa FROM students`),
      query(`SELECT c.id, c.code, c.name, COUNT(s.id) AS students FROM courses c
        LEFT JOIN students s ON s.course_id = c.id GROUP BY c.id ORDER BY students DESC, c.code`),
      query(`SELECT s.id, s.name, s.roll_no, s.admitted_on, c.code AS course_code FROM students s
        JOIN courses c ON c.id = s.course_id ORDER BY s.admitted_on DESC, s.id DESC LIMIT 5`),
    ])
    res.json({ totals, byCourse, recent })
  })
  app.use('/api', () => {
    throw new HttpError(404, 'Not found')
  })

  // serve the react build from the same server (for Render)
  if (clientDir && existsSync(clientDir)) {
    app.use(express.static(clientDir))
    app.get('/{*path}', (req, res) => res.sendFile(path.join(clientDir, 'index.html')))
  }

  app.use(errorHandler)
  return app
}
