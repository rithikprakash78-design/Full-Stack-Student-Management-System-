// creates tables, admin login and demo data
// if data is already there it will not be changed
import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import bcrypt from 'bcryptjs'
import { closePool, query } from './db.js'
import { courses, students } from './sample-data.js'

export async function setupDatabase({ adminEmail, adminPassword }) {
  if (!adminEmail || !adminPassword || adminPassword.length < 10) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (10 characters or more) before setting up the database.')
  }

  const schema = await readFile(new URL('../schema.sql', import.meta.url), 'utf8')
  for (const statement of schema.replace(/^--.*$/gm, '').split(';')) {
    if (statement.trim()) await query(statement)
  }

  await query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ('Administrator', ?, ?, 'admin')
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = 'admin'`,
    [adminEmail.trim().toLowerCase(), await bcrypt.hash(adminPassword, 10)],
  )

  const [{ total }] = await query('SELECT COUNT(*) AS total FROM courses')
  if (total > 0) return { seeded: false }

  await query('INSERT INTO courses (code, name, years) VALUES ?', [courses.map((c) => [c.code, c.name, c.years])])
  const saved = await query('SELECT id, code FROM courses')
  const idOf = Object.fromEntries(saved.map((c) => [c.code, c.id]))
  await query(
    'INSERT INTO students (roll_no, name, email, phone, course_id, year, cgpa, status, admitted_on) VALUES ?',
    [students.map((s) => [s.roll_no, s.name, s.email, s.phone, idOf[s.course], s.year, s.cgpa, s.status, s.admitted_on])],
  )
  return { seeded: true }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    const { seeded } = await setupDatabase({
      adminEmail: process.env.ADMIN_EMAIL,
      adminPassword: process.env.ADMIN_PASSWORD,
    })
    console.log(seeded ? 'Database ready, sample records added.' : 'Database ready, existing records kept.')
  } catch (error) {
    console.error('Database setup failed:', error.message)
    process.exitCode = 1
  } finally {
    await closePool()
  }
}
