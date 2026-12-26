import bcrypt from 'bcryptjs'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import jwt from 'jsonwebtoken'
import { query } from './db.js'
import { HttpError } from './errors.js'
import { loginSchema } from './validation.js'

const COOKIE = 'session'
const EIGHT_HOURS = 8 * 60 * 60

const cookieOptions = () => ({
  httpOnly: true, // js in the browser cannot read it
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
})

function secret() {
  const value = process.env.JWT_SECRET
  if (!value || value.length < 32) throw new Error('JWT_SECRET must be set to 32 characters or more')
  return value
}

function startSession(res, user) {
  const session = { id: user.id, name: user.name, role: user.role }
  const token = jwt.sign(session, secret(), { algorithm: 'HS256', expiresIn: EIGHT_HOURS })
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: EIGHT_HOURS * 1000 })
  res.json({ user: session })
}

export function requireLogin(req, res, next) {
  const key = secret()
  try {
    const { id, name, role } = jwt.verify(req.cookies[COOKIE] ?? '', key, { algorithms: ['HS256'] })
    req.user = { id, name, role }
  } catch {
    throw new HttpError(401, 'Please sign in')
  }
  next()
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') throw new HttpError(403, 'The demo account is read-only')
  next()
}

// used when the email is not found, so the response time is the same
const dummyHash = bcrypt.hashSync('no such user', 10)

export function authRoutes() {
  const router = Router()

  const loginLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts. Try again in 15 minutes.' },
  })

  router.post('/login', loginLimit, async (req, res) => {
    const { email, password } = loginSchema.parse(req.body)
    const [user] = await query('SELECT * FROM users WHERE email = ?', [email])
    const matches = await bcrypt.compare(password, user?.password_hash ?? dummyHash)
    if (!user || !matches) throw new HttpError(401, 'Email or password is incorrect')
    startSession(res, user)
  })

  // demo login, can only view the data
  router.post('/demo', (req, res) => {
    startSession(res, { id: 0, name: 'Demo visitor', role: 'viewer' })
  })

  router.post('/logout', (req, res) => {
    res.clearCookie(COOKIE, cookieOptions())
    res.status(204).end()
  })

  router.get('/me', requireLogin, (req, res) => res.json({ user: req.user }))

  return router
}
