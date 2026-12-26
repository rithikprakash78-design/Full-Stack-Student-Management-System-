import mysql from 'mysql2/promise'

let pool

// pool is created only when the first query runs
export function getPool() {
  if (!pool) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set. See .env.example.')
    pool = mysql.createPool({
      uri: process.env.DATABASE_URL,
      ssl: process.env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
      connectionLimit: 5,
      dateStrings: true,
      decimalNumbers: true,
    })
  }
  return pool
}

// always use ? for values to avoid sql injection
export async function query(sql, params = []) {
  const [result] = await getPool().query(sql, params)
  return result
}

export async function closePool() {
  await pool?.end()
  pool = undefined
}
