// starts mysql on port 3307 for local use, data is saved in .local-mysql folder
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readdir, realpath, rename, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'

const VERSION = '8.4.x'
const DATABASE = 'student_management'
const defaultDir = fileURLToPath(new URL('../../.local-mysql', import.meta.url))

async function findProgram() {
  const root = path.join(os.tmpdir(), 'mysqlmsn', 'binaries')
  const name = process.platform === 'win32' ? 'mysqld.exe' : 'mysqld'
  const versions = existsSync(root) ? await readdir(root) : []
  return versions
    .filter((version) => version.startsWith('8.4.'))
    .map((version) => path.join(root, version, 'mysql', 'bin', name))
    .find(existsSync)
}

async function getProgram() {
  const found = await findProgram()
  if (found) return found
  console.log('Downloading MySQL (first run only)...')
  const { createDB } = await import('mysql-memory-server')
  await (await createDB({ version: VERSION })).stop()
  const downloaded = await findProgram()
  if (!downloaded) throw new Error('MySQL could not be downloaded. Set DATABASE_URL in server/.env instead.')
  return downloaded
}

function initialise(program, dir) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, ['--no-defaults', '--initialize-insecure', `--datadir=${dir}`], { stdio: 'ignore' })
    child.on('error', reject)
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`MySQL setup stopped with code ${code}`))))
  })
}

const connect = (port) => mysql.createConnection({ host: '127.0.0.1', port, user: 'root', connectTimeout: 2000 })

export async function startLocalMysql({ dir = defaultDir, port = 3307 } = {}) {
  const data = path.join(dir, 'data')
  let connection = await connect(port).catch((error) => {
    if (error.code === 'ECONNREFUSED') return null
    throw new Error(`Port ${port} is used by another program (${error.code}).`)
  })
  let child

  if (connection) {
    // already running from last time, check that it is our own mysql
    const [[row]] = await connection.query('SELECT @@datadir AS dir')
    const same = existsSync(data) && (await realpath(row.dir)) === (await realpath(data))
    if (!same) {
      await connection.end()
      throw new Error(`Port ${port} is used by a different MySQL server.`)
    }
  } else {
    const program = await getProgram()
    if (!existsSync(data)) {
      console.log('Creating the local database...')
      const partial = path.join(dir, 'partial') // renamed after setup is complete
      await rm(partial, { recursive: true, force: true })
      await mkdir(dir, { recursive: true })
      await initialise(program, partial)
      await rename(partial, data)
    }
    child = spawn(
      program,
      ['--no-defaults', `--datadir=${data}`, `--port=${port}`, '--bind-address=127.0.0.1', '--mysqlx=OFF',
        `--socket=${path.join(os.tmpdir(), `sms-${port}.sock`)}`, `--log-error=${path.join(dir, 'mysql.log')}`],
      { stdio: 'ignore' },
    )
    let stopped = false
    child.on('error', () => (stopped = true))
    child.on('exit', () => (stopped = true))
    for (let tries = 0; !connection; tries++) {
      if (stopped || tries > 120) throw new Error(`MySQL did not start. See ${path.join(dir, 'mysql.log')}`)
      await new Promise((resolve) => setTimeout(resolve, 500))
      connection = await connect(port).catch(() => null)
    }
  }

  await connection.query(`CREATE DATABASE IF NOT EXISTS ${DATABASE}`)
  await connection.end()

  return {
    url: `mysql://root@127.0.0.1:${port}/${DATABASE}`,
    async stop() {
      const exited = child && new Promise((resolve) => child.once('exit', resolve))
      const last = await connect(port)
      await last.query('SHUTDOWN').catch(() => {})
      last.destroy()
      await exited
    },
  }
}
