// A fake "BeautyCRM" used ONLY by `node scripts/verify-all.mjs --selftest-boot`.
// It imitates the log lines and a few API answers of the real application so that the
// verification script's decisions (confirm target database, refuse to call the API, stop the
// process) can be tested without Maven or a database.
//
// FAKE_SCENARIO: good | wrong-db | wrong-db-stubborn | no-flyway | flyway-error
import http from 'node:http'
import fs from 'node:fs'

const scenario = process.env.FAKE_SCENARIO || 'good'
const port = Number(process.env.SERVER_PORT)
const db = scenario.startsWith('wrong-db') ? 'beauty_crm' : 'beauty_crm_flyway_test'

if (scenario === 'wrong-db-stubborn') process.on('SIGTERM', () => { /* ignore: must be force-killed */ })

console.log(`WARN Database target: '${db}'`)
if (scenario !== 'no-flyway') {
  console.log(`INFO Database: jdbc:mysql://localhost:3306/${db} (MySQL 8.0)`)
  console.log('INFO Successfully validated 5 migrations')
}
if (scenario === 'flyway-error') console.log('ERROR FlywayException: Validate failed: Migrations have failed validation')

let created = false
let deleted = false
const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(body ? JSON.stringify(body) : '')
}

http.createServer((req, res) => {
  fs.appendFileSync(process.env.FAKE_LOG, `${req.method} ${req.url}\n`)
  let raw = ''
  req.on('data', (chunk) => { raw += chunk })
  req.on('end', () => {
    const loggedIn = (req.headers.authorization || '') === 'Bearer fake-token'
    let body = {}
    try { body = raw ? JSON.parse(raw) : {} } catch { /* invalid JSON -> empty */ }

    if (req.method === 'POST' && req.url === '/api/auth/login') {
      return body.email ? send(res, 200, { token: 'fake-token' }) : send(res, 400, { message: 'invalid' })
    }
    if (!loggedIn) return send(res, 401)
    if (req.url === '/api/clients' || req.url === '/api/staff') return send(res, 200, [])
    if (req.method === 'POST' && req.url === '/api/services') {
      if (!body.name || body.price < 0) return send(res, 400, { message: 'invalid' })
      if (created) return send(res, 409, { message: 'duplicate' })
      created = true
      return send(res, 201, { id: 7 })
    }
    if (req.url === '/api/services/7/status') return send(res, 200, { id: 7 })
    if (req.url === '/api/services/7') {
      if (req.method === 'DELETE') { deleted = true; return send(res, 204) }
      return deleted ? send(res, 404, { message: 'not found' }) : send(res, 200, { id: 7 })
    }
    return send(res, 404, { message: 'not found' })
  })
}).listen(port, () => console.log('INFO Started BeautyCrmApplication in 1.0 seconds'))
