// for running in local. starts a local mysql if DATABASE_URL is not given
import 'dotenv/config'
import { startLocalMysql } from './local-mysql.js'
import { setupDatabase } from './setup-db.js'

process.env.JWT_SECRET ||= 'development-only-secret-do-not-deploy-this'

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = (await startLocalMysql()).url
  process.env.DB_SSL = 'false'
  await setupDatabase({ adminEmail: 'admin@example.com', adminPassword: 'admin-local' })
  console.log('Sign in with admin@example.com / admin-local')
}

await import('./index.js')
