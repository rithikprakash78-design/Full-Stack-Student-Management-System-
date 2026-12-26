import { ZodError } from 'zod'

export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

// roll number, email and course code should be unique
export function duplicateError(error, fieldLabels) {
  if (error.code !== 'ER_DUP_ENTRY') return error
  const key = error.sqlMessage?.match(/for key '(?:.*\.)?(.+)'/)?.[1]
  if (!fieldLabels[key]) return new HttpError(409, 'That record already exists')
  const message = `This ${fieldLabels[key]} is already in use`
  return new HttpError(409, message, { [key]: message })
}

// express needs all 4 arguments here, even if next is not used
export function errorHandler(error, req, res, next) {
  if (error instanceof ZodError) {
    const fields = {}
    for (const issue of error.issues) fields[issue.path[0] ?? 'form'] ??= issue.message
    return res.status(400).json({ error: 'Check the highlighted fields', fields })
  }
  if (error instanceof HttpError) {
    return res.status(error.status).json({ error: error.message, fields: error.fields })
  }
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ error: 'The request could not be read' })
  }
  console.error(error)
  res.status(500).json({ error: 'Something went wrong on the server' })
}
