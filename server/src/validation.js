import { z } from 'zod'

const text = (label, max) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `${label} is too long`)

const isRealDate = (value) => {
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

export const loginSchema = z.object({
  email: text('Email', 120).toLowerCase(),
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required').max(72, 'Password is too long'),
})

export const studentSchema = z.object({
  roll_no: text('Roll number', 20).toUpperCase().regex(/^[A-Z0-9-]+$/, 'Use letters, numbers and hyphens only'),
  name: text('Name', 80),
  email: text('Email', 120).toLowerCase().pipe(z.email('Enter a valid email address')),
  phone: text('Phone', 20).regex(/^\+?[0-9][0-9 -]{6,18}$/, 'Enter a valid phone number'),
  course_id: z.number({ error: 'Choose a course' }).int().positive('Choose a course'),
  year: z.number({ error: 'Choose a year' }).int().min(1, 'Choose a year').max(6, 'Choose a year'),
  cgpa: z.number({ error: 'CGPA must be a number' }).min(0, 'CGPA is 0 to 10').max(10, 'CGPA is 0 to 10').nullable(),
  status: z.enum(['active', 'on_leave', 'graduated'], { error: 'Choose a status' }),
  admitted_on: z
    .string({ error: 'Admission date is required' })
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Admission date is required')
    .refine(isRealDate, 'Enter a real date'),
})

export const courseSchema = z.object({
  code: text('Code', 12).toUpperCase().regex(/^[A-Z0-9-]+$/, 'Use letters, numbers and hyphens only'),
  name: text('Name', 100),
  years: z.number({ error: 'Enter the length in years' }).int('Use whole years').min(1, 'Use 1 to 6 years').max(6, 'Use 1 to 6 years'),
})

// if a filter value is wrong, use the default value
export const listSchema = z.object({
  search: z.string().trim().max(80).catch(''),
  course: z.coerce.number().int().positive().optional().catch(undefined),
  year: z.coerce.number().int().min(1).max(6).optional().catch(undefined),
  status: z.enum(['active', 'on_leave', 'graduated']).optional().catch(undefined),
  sort: z.enum(['name', 'roll_no', 'course', 'year', 'cgpa', 'admitted_on']).catch('name'),
  dir: z.enum(['asc', 'desc']).catch('asc'),
  page: z.coerce.number().int().min(1).max(100000).catch(1),
  limit: z.coerce.number().int().min(1).max(50).catch(8),
})
