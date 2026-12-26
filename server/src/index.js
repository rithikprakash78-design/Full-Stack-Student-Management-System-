import 'dotenv/config'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.js'

const port = process.env.PORT || 4000
createApp({ clientDir: fileURLToPath(new URL('../../client/dist', import.meta.url)) }).listen(port, () => {
  console.log(`Student Management System on http://localhost:${port}`)
})
