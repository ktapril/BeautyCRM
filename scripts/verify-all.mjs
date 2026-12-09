#!/usr/bin/env node
// One-command verification of the whole project on the TEST database.
//
//   node scripts/verify-all.mjs                 full run (build, tests, Spring Boot start, API smoke, frontend)
//   node scripts/verify-all.mjs --no-boot       skip starting the application
//   node scripts/verify-all.mjs --selftest      check the script's own logic (no Maven, no database)
//   node scripts/verify-all.mjs --selftest-boot check start/confirm/stop decisions against a fake application
//
// It writes verification-report.md (no passwords, no JWT secret) that can be sent as is.
// Safety: it refuses to run unless the effective database name contains the text from
// APP_REQUIRE_DB_NAME (e.g. "_test"). The real database is never touched.

import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const IS_WIN = process.platform === 'win32'
const SECRET_KEYS = ['DB_PASSWORD', 'JWT_SECRET', 'MAIL_PASSWORD', 'OWNER_PASSWORD']

// ---------------------------------------------------------------- pure logic

export function parseEnvFile(text) {
  const result = {}
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq < 1) continue
    let value = line.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    result[line.slice(0, eq).trim()] = value
  }
  return result
}

/** Same rule as dotenv-cli: a variable already present in the environment beats the file. */
export function effectiveEnv(fileVars, processEnv) {
  const result = { ...fileVars }
  for (const key of Object.keys(fileVars)) {
    if (processEnv[key] !== undefined) result[key] = processEnv[key]
  }
  for (const key of ['DB_URL', 'APP_REQUIRE_DB_NAME', 'DB_USERNAME', 'DB_PASSWORD', 'JWT_SECRET', 'SERVER_PORT']) {
    if (result[key] === undefined && processEnv[key] !== undefined) result[key] = processEnv[key]
  }
  return result
}

/** Same rule as DatabaseTargetGuard.java: a well-formed MySQL/MariaDB JDBC URL, otherwise "". */
export function databaseName(jdbcUrl) {
  const match = /^jdbc:(?:mysql|mariadb):\/\/([^/?#\s]+)\/([A-Za-z0-9_$.\-]+)(?:\?.*)?$/.exec((jdbcUrl || '').trim())
  return match ? match[2] : ''
}

/** Returns an error text, or null when it is safe to proceed. */
export function safetyProblem(env) {
  const required = (env.APP_REQUIRE_DB_NAME || '').trim()
  if (!required) return 'APP_REQUIRE_DB_NAME is not set (use "_test")'
  if (required.length < 3) return 'APP_REQUIRE_DB_NAME is too short'
  const name = databaseName(env.DB_URL)
  if (!name) return 'DB_URL is missing or is not a valid jdbc:mysql://host:port/database URL'
  if (!name.toLowerCase().includes(required.toLowerCase())) return `database "${name}" does not contain "${required}"`
  if (!required.toLowerCase().includes('test')) return `APP_REQUIRE_DB_NAME must contain "test" for a verification run, got "${required}"`
  if (name.toLowerCase() === 'beauty_crm') return 'refusing to touch the real database "beauty_crm"'
  return null
}

const FLYWAY_OK = /Successfully applied \d+ migrations?|Successfully validated \d+ migrations?|is up to date\. No migration necessary|Successfully baselined/i
const FLYWAY_FAILED = /FlywayException|Migration .* failed|Validate failed|Migrations have failed validation|Detected failed migration/i

/**
 * Evidence from the application log. Returns a list of problems; an EMPTY list means:
 * the application is connected to the expected database AND Flyway reported success.
 * Anything missing counts as a problem (fail-closed): nothing is assumed.
 */
export function evaluateBootOutput(output, expectedDb) {
  const problems = []
  const expected = (expectedDb || '').toLowerCase()

  const target = (output.match(/Database target: '([^']*)'/) || [])[1]
  if (target === undefined) problems.push('в логе нет строки "Database target": целевая БД не подтверждена')
  else if (!expected || target.toLowerCase() !== expected) problems.push(`приложение подключено к БД '${target}', ожидалась '${expectedDb}'`)

  const flywayDb = (output.match(/Database: jdbc:(?:mysql|mariadb):\/\/[^\s/]+\/([^\s?(]+)/i) || [])[1]
  if (flywayDb !== undefined && flywayDb.toLowerCase() !== expected) problems.push(`Flyway работает с БД '${flywayDb}', ожидалась '${expectedDb}'`)

  if (FLYWAY_FAILED.test(output)) problems.push('Flyway сообщил об ошибке миграции')
  if (!FLYWAY_OK.test(output)) problems.push('успешное применение или проверка миграций Flyway не подтверждены логом')

  return problems
}

export function parseSurefire(xmlTexts) {
  const total = { tests: 0, failures: 0, errors: 0, skipped: 0, classes: [] }
  for (const xml of xmlTexts) {
    const head = xml.match(/<testsuite\b[^>]*>/)
    if (!head) continue
    const attr = (name) => Number((head[0].match(new RegExp(`\\b${name}="(\\d+)"`)) || [0, 0])[1])
    const suite = { name: (head[0].match(/\bname="([^"]+)"/) || [0, '?'])[1],
      tests: attr('tests'), failures: attr('failures'), errors: attr('errors'), skipped: attr('skipped') }
    for (const key of ['tests', 'failures', 'errors', 'skipped']) total[key] += suite[key]
    total.classes.push(suite)
  }
  return total
}

export function mask(text, env) {
  let out = text
  for (const key of SECRET_KEYS) {
    const value = env[key]
    if (value && value.length >= 4) out = out.split(value).join('***')
  }
  return out
}

// ------------------------------------------------------------------ selftest

function selftest() {
  const assert = (cond, message) => { if (!cond) { console.error('SELFTEST FAILED:', message); process.exit(1) } }
  const file = parseEnvFile('# c\nDB_URL=jdbc:mysql://h:3306/beauty_crm_flyway_test?x=1\nAPP_REQUIRE_DB_NAME="_test"\n\nBAD\n')
  assert(file.APP_REQUIRE_DB_NAME === '_test' && !('BAD' in file), 'parseEnvFile')
  assert(databaseName(file.DB_URL) === 'beauty_crm_flyway_test', 'databaseName')
  assert(safetyProblem(file) === null, 'safe config must pass')
  const shellWins = effectiveEnv(file, { DB_URL: 'jdbc:mysql://h/beauty_crm' })
  assert(databaseName(shellWins.DB_URL) === 'beauty_crm', 'a shell variable must win over the file (dotenv-cli rule)')
  assert(safetyProblem(shellWins) !== null, 'real database must be refused')
  assert(safetyProblem({ DB_URL: 'jdbc:mysql://h/beauty_crm_test' }) !== null, 'missing APP_REQUIRE_DB_NAME must be refused')
  assert(safetyProblem({ DB_URL: 'jdbc:mysql://h/prod', APP_REQUIRE_DB_NAME: '_test' }) !== null, 'name without _test must be refused')
  assert(safetyProblem({ DB_URL: 'jdbc:mysql://h:3306/beauty_crm', APP_REQUIRE_DB_NAME: 'beauty_crm' }) !== null, 'requiring the real name must be refused for a verification run')
  assert(safetyProblem({ DB_URL: 'not a url', APP_REQUIRE_DB_NAME: '_test' }) !== null, 'malformed URL must be refused')
  assert(safetyProblem({ DB_URL: 'jdbc:mysql://h:3306/BEAUTY_CRM_FLYWAY_TEST', APP_REQUIRE_DB_NAME: '_Test' }) === null, 'case-insensitive')
  assert(safetyProblem({ DB_URL: 'jdbc:mysql://h:3306/x_test', APP_REQUIRE_DB_NAME: '  ' }) !== null, 'blank requirement must be refused')
  const xml = ['<testsuite name="A" tests="3" errors="0" skipped="1" failures="1">', '<testsuite name="B" tests="2" errors="1" skipped="0" failures="0">']
  const sum = parseSurefire(xml)
  assert(sum.tests === 5 && sum.failures === 1 && sum.errors === 1 && sum.skipped === 1, 'parseSurefire')
  assert(mask('pw=secret123 ok', { DB_PASSWORD: 'secret123' }) === 'pw=*** ok', 'mask')
  const goodLog = "WARN Database target: 'beauty_crm_flyway_test'\nINFO Database: jdbc:mysql://localhost:3306/beauty_crm_flyway_test (MySQL 8.0)\nINFO Successfully applied 4 migrations to schema `beauty_crm_flyway_test`"
  assert(evaluateBootOutput(goodLog, 'beauty_crm_flyway_test').length === 0, 'a confirmed start must pass')
  assert(evaluateBootOutput(goodLog.replace(/beauty_crm_flyway_test/g, 'beauty_crm'), 'beauty_crm_flyway_test').length > 0, 'wrong database must be a problem')
  assert(evaluateBootOutput(goodLog.replace("WARN Database target: 'beauty_crm_flyway_test'", "WARN Database target: 'beauty_crm'"), 'beauty_crm_flyway_test').length > 0, 'wrong target line')
  assert(evaluateBootOutput(goodLog.replace(/INFO Successfully applied.*/, ''), 'beauty_crm_flyway_test').length > 0, 'unconfirmed migrations must be a problem')
  assert(evaluateBootOutput(goodLog + '\nERROR FlywayException: Validate failed', 'beauty_crm_flyway_test').length > 0, 'Flyway error must be a problem')
  assert(evaluateBootOutput('Started BeautyCrmApplication', 'beauty_crm_flyway_test').length >= 2, 'no evidence at all must be a problem')
  assert(evaluateBootOutput(goodLog, '').length > 0, 'empty expected database must be a problem')
  const netstat = ['Active Connections', '', '  Proto  Local Address          Foreign Address        State           PID',
    '  TCP    0.0.0.0:135            0.0.0.0:0              LISTENING       1180',
    '  TCP    0.0.0.0:8080           0.0.0.0:0              LISTENING       23456',
    '  TCP    [::]:8080              [::]:0                 LISTENING       23456',
    '  TCP    127.0.0.1:18080        0.0.0.0:0              LISTENING       999',
    '  TCP    127.0.0.1:8080         127.0.0.1:51234        ESTABLISHED     23456',
    '  TCP    192.168.1.5:50808      10.0.0.1:443           ESTABLISHED     777'].join('\r\n')
  assert(JSON.stringify(listeningPids(netstat, 8080)) === '["23456"]', 'netstat parsing: only the LISTENING owner of exactly port 8080')
  assert(listeningPids(netstat, 80).length === 0, 'netstat parsing: port 80 must not match 8080 or 50808')
  console.log('selftest OK (21 checks)')
}

// ------------------------------------------------------------------- runtime

const args = process.argv.slice(2)

const report = []
const results = []
let childEnv = {}

function log(line) { console.log(line); report.push(line) }

function record(step, status, detail = '') {
  results.push({ step, status, detail })
  log(`${status === 'PASS' ? '[PASS]' : status === 'SKIP' ? '[SKIP]' : '[FAIL]'} ${step}${detail ? ' - ' + detail : ''}`)
}

function run(command, commandArgs, { cwd = ROOT, timeoutMs = 30 * 60 * 1000 } = {}) {
  const r = spawnSync(command, commandArgs, {
    cwd, env: childEnv, encoding: 'utf8', shell: IS_WIN, timeout: timeoutMs, maxBuffer: 256 * 1024 * 1024,
  })
  return { code: r.status ?? 1, out: mask(`${r.stdout || ''}${r.stderr || ''}`, childEnv), error: r.error }
}

const tail = (text, lines = 25) => text.trim().split(/\r?\n/).slice(-lines).join('\n')
const mvnw = IS_WIN ? 'mvnw.cmd' : './mvnw'

async function main() {
  log(`# Verification report\n\n- date: ${new Date().toISOString()}\n- platform: ${process.platform}, node ${process.version}`)

  // 1. configuration and safety
  const envFileName = args.find((a) => a.startsWith('--env='))?.slice(6) || '.env.test'
  const envPath = join(ROOT, envFileName)
  if (!existsSync(envPath)) {
    record('configuration', 'FAIL', `${envFileName} not found (copy .env.test.example and fill it in)`)
    return finish()
  }
  const effective = effectiveEnv(parseEnvFile(readFileSync(envPath, 'utf8')), process.env)
  const problem = safetyProblem(effective)
  if (problem) {
    record('safety check (test database only)', 'FAIL', problem)
    return finish()
  }
  childEnv = { ...process.env, ...effective }
  record('safety check (test database only)', 'PASS', `database = ${databaseName(effective.DB_URL)}`)

  const missing = ['DB_USERNAME', 'DB_PASSWORD', 'JWT_SECRET', 'OWNER_EMAIL', 'OWNER_PASSWORD'].filter((k) => !effective[k])
  if (missing.length) {
    record('configuration', 'FAIL', `not set: ${missing.join(', ')}`)
    return finish()
  }

  // 2. tools
  const java = run('java', ['-version'])
  const javaMajor = Number((java.out.match(/version "(\d+)/) || [0, 0])[1])
  const javaLine = java.out.split(/\r?\n/).find((l) => /version "/.test(l)) || 'java not found'
  record('java 21+', javaMajor >= 21 ? 'PASS' : 'FAIL', javaLine.trim())

  // 3. frontend (needs no database)
  const frontend = join(ROOT, 'frontend')
  if (!existsSync(join(frontend, 'node_modules', 'vite', 'package.json'))) {
    const install = run('npm', ['ci'], { cwd: frontend })
    record('frontend: npm ci (dependencies were not installed)', install.code === 0 ? 'PASS' : 'FAIL', install.code === 0 ? '' : tail(install.out, 8))
  }
  const build = run('npm', ['run', 'build'], { cwd: frontend })
  record('frontend: npm run build (tsc + vite)', build.code === 0 ? 'PASS' : 'FAIL', build.code === 0 ? '' : tail(build.out, 8))
  const lint = run('npx', ['oxlint'], { cwd: frontend })
  const lintSummary = (lint.out.match(/Found \d+ warnings? and \d+ errors?/) || [''])[0]
  record('frontend: oxlint', lint.code === 0 ? 'PASS' : 'FAIL', lintSummary)
  const ftest = run('npm', ['test'], { cwd: frontend })
  const fSummary = (ftest.out.match(/Tests\s+[^\n]*/) || [''])[0].replace(/\u001b\[[0-9;]*m/g, '').trim()
  record('frontend: component tests (vitest)', ftest.code === 0 ? 'PASS' : 'FAIL', fSummary)

  // 4. backend build and tests
  const compile = run(mvnw, ['-B', 'clean', 'compile'])
  record('backend: mvnw clean compile', compile.code === 0 ? 'PASS' : 'FAIL', compile.code === 0 ? '' : tail(compile.out, 12))

  if (compile.code === 0) {
    const test = run(mvnw, ['-B', 'test'])
    const dir = join(ROOT, 'target', 'surefire-reports')
    const xmls = existsSync(dir) ? readdirSync(dir).filter((f) => /^TEST-.*\.xml$/.test(f)).map((f) => readFileSync(join(dir, f), 'utf8')) : []
    const sum = parseSurefire(xmls)
    const line = `tests ${sum.tests}, failures ${sum.failures}, errors ${sum.errors}, skipped ${sum.skipped}`
    const ok = test.code === 0 && sum.tests > 0 && sum.failures === 0 && sum.errors === 0 && sum.skipped === 0
    record('backend: mvnw test (unit + integration)', ok ? 'PASS' : 'FAIL',
      ok ? line : `${line}${sum.skipped ? ' (skipped tests: DB_URL must contain "test")' : ''}\n${tail(test.out, 20)}`)
    for (const suite of sum.classes) log(`    ${suite.name}: ${suite.tests} tests, ${suite.failures} failures, ${suite.errors} errors, ${suite.skipped} skipped`)
  } else {
    record('backend: mvnw test (unit + integration)', 'SKIP', 'compile failed')
  }

  // 5. start the application and call the API
  if (args.includes('--no-boot')) record('backend: Spring Boot start and API smoke checks', 'SKIP', '--no-boot')
  else await bootAndSmoke(effective)

  finish()
}

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms))

function portOpen(port) {
  return new Promise((resolveOpen) => {
    const socket = net.connect({ port: Number(port), host: '127.0.0.1' })
    socket.setTimeout(1500, () => { socket.destroy(); resolveOpen(false) })
    socket.once('connect', () => { socket.destroy(); resolveOpen(true) })
    socket.once('error', () => resolveOpen(false))
  })
}

async function waitPortClosed(port, timeoutMs) {
  const end = Date.now() + timeoutMs
  while (Date.now() < end) {
    if (!(await portOpen(port))) return true
    await sleep(300)
  }
  return !(await portOpen(port))
}

/** Kills the process and everything it started. Windows: taskkill /T /F; POSIX: the process group. */
function killTree(app, force) {
  if (IS_WIN) {
    spawnSync('taskkill', ['/pid', String(app.pid), '/T', '/F'], { stdio: 'ignore' })
    return
  }
  try { process.kill(-app.pid, force ? 'SIGKILL' : 'SIGTERM') } catch { /* already gone */ }
}

/** PIDs that LISTEN on the port, from the output of `netstat -ano -p TCP` (Windows format). */
export function listeningPids(netstatOutput, port) {
  const pattern = new RegExp(`^\\s*TCP\\s+\\S+:${Number(port)}\\s+\\S+\\s+LISTENING\\s+(\\d+)`, 'i')
  const pids = new Set()
  for (const line of netstatOutput.split(/\r?\n/)) {
    const match = line.match(pattern)
    if (match) pids.add(match[1])
  }
  return [...pids]
}

/** Windows fallback: the Java process can outlive cmd.exe, so kill whatever still listens on the port. */
function killListenerOnWindows(port) {
  if (!IS_WIN) return
  const out = spawnSync('netstat', ['-ano', '-p', 'TCP'], { encoding: 'utf8' }).stdout || ''
  for (const pid of listeningPids(out, port)) spawnSync('taskkill', ['/pid', pid, '/T', '/F'], { stdio: 'ignore' })
}

/**
 * Stops the application and PROVES it: the process has exited and the port is closed.
 * Gentle first, then forced; on Windows also by the port owner. Never reports success on hope.
 */
async function stopApp(app, port, graceMs = 15000) {
  const exited = () => app.exitCode !== null || app.signalCode !== null
  const waitExit = async (ms) => {
    const end = Date.now() + ms
    while (Date.now() < end) { if (exited()) return true; await sleep(200) }
    return exited()
  }

  killTree(app, false)
  let hasExited = await waitExit(graceMs)
  if (!hasExited) { killTree(app, true); hasExited = await waitExit(10000) }

  let closed = await waitPortClosed(port, 3000)
  if (!closed) {   // the listener can outlive the launcher (sh / cmd.exe): force it
    killTree(app, true)
    killListenerOnWindows(port)
    closed = await waitPortClosed(port, 10000)
  }
  return { exited: hasExited, portClosed: closed }
}

/**
 * Starts the application, CONFIRMS from its log that it works on the expected (test) database and
 * that Flyway succeeded, and only then calls the API. If anything is unconfirmed the application is
 * stopped immediately and not a single API request is made.
 *
 * options.command / options.graceMs exist for the script's own self-test (fake application).
 */
async function bootAndSmoke(effective, { command, graceMs } = {}) {
  const port = effective.SERVER_PORT || '8080'
  const base = `http://localhost:${port}`
  const expectedDb = databaseName(effective.DB_URL)
  let output = ''

  const app = command
    ? spawn(command, [], { cwd: ROOT, env: childEnv, shell: true, detached: !IS_WIN })
    : spawn(mvnw, ['-B', 'spring-boot:run'], { cwd: ROOT, env: childEnv, shell: IS_WIN, detached: !IS_WIN })
  const collect = (data) => { output += data.toString() }
  app.stdout.on('data', collect)
  app.stderr.on('data', collect)

  const finishApp = async (label = 'backend: application stopped') => {
    const stopped = await stopApp(app, port, graceMs)
    record(label, stopped.exited && stopped.portClosed ? 'PASS' : 'FAIL',
      `process ${stopped.exited ? 'exited' : 'STILL RUNNING'}, port ${port} ${stopped.portClosed ? 'closed' : 'STILL OPEN'}`)
  }

  const started = await new Promise((resolveStart) => {
    const timer = setTimeout(() => resolveStart(false), 240000)
    const poll = setInterval(() => {
      if (/Started BeautyCrmApplication/.test(output)) { clearTimeout(timer); clearInterval(poll); resolveStart(true) }
    }, 500)
    app.on('exit', () => { clearTimeout(timer); clearInterval(poll); resolveStart(/Started BeautyCrmApplication/.test(output)) })
  })

  if (!started) {
    record('backend: Spring Boot start', 'FAIL', tail(mask(output, childEnv), 25))
    await finishApp()
    record('backend: API smoke checks', 'SKIP', 'приложение не запущено')
    return
  }
  record('backend: Spring Boot start', 'PASS', `port ${port}`)

  // confirm BEFORE any API request: the right database and successful migrations
  const problems = evaluateBootOutput(output, expectedDb)
  if (problems.length > 0) {
    for (const problem of problems) record('backend: target database and Flyway confirmation', 'FAIL', problem)
    await finishApp('backend: application stopped immediately')
    record('backend: API smoke checks', 'SKIP', 'остановлено до API-проверок: целевая БД или миграции не подтверждены')
    return
  }
  record('backend: target database confirmed', 'PASS', `database = ${expectedDb}`)
  record('backend: Flyway migrations confirmed', 'PASS')

  const call = async (method, path, { token, body } = {}) => {
    const headers = {}
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (token) headers.Authorization = `Bearer ${token}`
    const response = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
    const text = await response.text()
    return { status: response.status, text }
  }
  const expect = (label, got, wanted) =>
    record(`API: ${label}`, got.status === wanted ? 'PASS' : 'FAIL', got.status === wanted ? `HTTP ${wanted}` : `expected ${wanted}, got ${got.status}`)

  try {
    expect('login with {} -> validation error, not 403', await call('POST', '/api/auth/login', { body: {} }), 400)
    expect('protected endpoint without token -> 401', await call('GET', '/api/services'), 401)
    expect('protected endpoint with garbage token -> 401', await call('GET', '/api/services', { token: 'garbage.token.value' }), 401)
    expect('unknown URL when logged out -> 401', await call('GET', '/api/no-such'), 401)

    const login = await call('POST', '/api/auth/login', { body: { email: effective.OWNER_EMAIL, password: effective.OWNER_PASSWORD } })
    expect('owner login', login, 200)
    const token = login.status === 200 ? JSON.parse(login.text).token : null
    if (!token) return

    expect('GET /api/clients as OWNER', await call('GET', '/api/clients', { token }), 200)
    expect('GET /api/staff as OWNER', await call('GET', '/api/staff', { token }), 200)
    expect('unknown URL when logged in -> 404', await call('GET', '/api/no-such', { token }), 404)
    expect('service with invalid data -> 400', await call('POST', '/api/services', { token, body: { name: '', price: -1, durationMinutes: 0 } }), 400)

    const name = `verify-all ${Date.now()}`
    const created = await call('POST', '/api/services', { token, body: { name, price: 100, durationMinutes: 30 } })
    expect('create service', created, 201)
    if (created.status === 201) {
      const id = JSON.parse(created.text).id
      expect('duplicate service name -> 409', await call('POST', '/api/services', { token, body: { name: name.toUpperCase(), price: 1, durationMinutes: 10 } }), 409)
      expect('read service', await call('GET', `/api/services/${id}`, { token }), 200)
      expect('disable service', await call('PATCH', `/api/services/${id}/status`, { token, body: { active: false } }), 200)
      expect('delete service', await call('DELETE', `/api/services/${id}`, { token }), 204)
      expect('deleted service -> 404', await call('GET', `/api/services/${id}`, { token }), 404)
    }
  } catch (error) {
    record('API smoke checks', 'FAIL', String(error))
  } finally {
    await finishApp()
  }
}

function finish() {
  const failed = results.filter((r) => r.status === 'FAIL').length
  const passed = results.filter((r) => r.status === 'PASS').length
  const skipped = results.filter((r) => r.status === 'SKIP').length
  log(`\n## Result: ${failed === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} (${passed} passed, ${failed} failed, ${skipped} skipped)`)
  writeFileSync(join(ROOT, 'verification-report.md'), report.join('\n') + '\n', 'utf8')
  console.log('\nReport written to verification-report.md (contains no passwords or secrets).')
  process.exit(failed === 0 ? 0 : 1)
}

/** Runs bootAndSmoke against a fake application in five scenarios. */
async function selftestBoot() {
  const dir = mkdtempSync(join(tmpdir(), 'verify-all-'))
  const logFile = join(dir, 'requests.log')
  const fakeApp = join(ROOT, 'scripts', 'fixtures', 'fake-app.mjs')
  const port = '18080'
  const effective = {
    DB_URL: 'jdbc:mysql://localhost:3306/beauty_crm_flyway_test',
    OWNER_EMAIL: 'owner@test.local', OWNER_PASSWORD: 'unused', SERVER_PORT: port,
  }
  const scenarios = [
    ['wrong-db', false],
    ['wrong-db-stubborn', false],
    ['no-flyway', false],
    ['flyway-error', false],
    ['good', true],
  ]

  let failures = 0
  for (const [name, mustPass] of scenarios) {
    results.length = 0
    writeFileSync(logFile, '')
    childEnv = { ...process.env, FAKE_SCENARIO: name, FAKE_LOG: logFile, SERVER_PORT: port }

    await bootAndSmoke(effective, { command: `node "${fakeApp}"`, graceMs: 1500 })

    const requests = readFileSync(logFile, 'utf8').split('\n').filter(Boolean).length
    const failed = results.filter((r) => r.status === 'FAIL').length
    const stopped = results.some((r) => /application stopped/.test(r.step) && r.status === 'PASS')
    const portClosed = !(await portOpen(port))
    const ok = mustPass
      ? failed === 0 && requests > 0 && stopped && portClosed
      : failed > 0 && requests === 0 && stopped && portClosed
    console.log(`${ok ? 'OK ' : 'BAD'}  scenario ${name.padEnd(18)} failures=${failed}  API requests=${requests}  stopped=${stopped}  port closed=${portClosed}`)
    if (!ok) failures += 1
  }

  rmSync(dir, { recursive: true, force: true })
  console.log(failures === 0 ? 'selftest-boot OK (5 scenarios)' : `selftest-boot FAILED (${failures})`)
  process.exit(failures === 0 ? 0 : 1)
}

if (args.includes('--selftest')) {
  selftest()
} else if (args.includes('--selftest-boot')) {
  await selftestBoot()
} else {
  main().catch((error) => { record('verify-all', 'FAIL', String(error)); finish() })
}

