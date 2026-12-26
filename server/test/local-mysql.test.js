import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import mysql from 'mysql2/promise'
import { startLocalMysql } from '../src/local-mysql.js'

test('local records survive a restart', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'sms-test-'))
  const options = { dir, port: 33071 }
  let server
  try {
    server = await startLocalMysql(options)
    let db = await mysql.createConnection(server.url)
    await db.query('CREATE TABLE kept (word VARCHAR(20))')
    await db.query("INSERT INTO kept VALUES ('hello')")
    await db.end()
    await server.stop()

    server = await startLocalMysql(options)
    db = await mysql.createConnection(server.url)
    assert.deepEqual((await db.query('SELECT word FROM kept'))[0].map((r) => r.word), ['hello'])
    await db.end()
  } finally {
    await server?.stop().catch(() => {})
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
  }
})
