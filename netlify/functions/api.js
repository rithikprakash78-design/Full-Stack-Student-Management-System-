// runs the express app on netlify
import serverless from 'serverless-http'
import { createApp } from '../../server/src/app.js'

process.env.NODE_ENV = 'production'
const handle = serverless(createApp())

export const handler = (event, context) => {
  // don't wait for db connections to close
  context.callbackWaitsForEmptyEventLoop = false
  // user ip from netlify, needed for the login limit
  const ip = event.headers['x-nf-client-connection-ip']
  if (ip) {
    event.headers['x-forwarded-for'] = ip
    event.requestContext = { ...event.requestContext, identity: { sourceIp: ip } }
  }
  event.path = event.path.replace(/^\/\.netlify\/functions\/api/, '/api')
  return handle(event, context)
}
