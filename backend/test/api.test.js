const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { spawn, spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDatabase } = require('../config/database');
const User = require('../models/User');
const Employee = require('../models/Employee');
const secret = randomBytes(48).toString('hex');
const logDir = fs.mkdtempSync(path.join(os.tmpdir(), 'assignment2-test-logs-'));
let mongo, server, base, tokenA, tokenB, userA, userB, employeeA, employeeB;
const accountA = { username: 'test_user_a', email: 'user-a@example.test', password: 'Aa1' + randomBytes(18).toString('hex') };
const accountB = { username: 'test_user_b', email: 'user-b@example.test', password: 'Bb2' + randomBytes(18).toString('hex') };
const employee = { first_name: 'Sample', last_name: 'Employee', email: 'employee@example.test', position: 'Developer', salary: 65000, date_of_joining: '2026-10-16', department: 'Engineering' };
const projectDirectory = path.join(__dirname, '..');

async function request(method, url, body, token, origin = base, headers = {}) {
  const response = await fetch(origin + url, {
    method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, data: text ? JSON.parse(text) : undefined, text };
}
async function listen(app) {
  const listener = app.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  return { server: listener, base: 'http://127.0.0.1:' + listener.address().port };
}
const close = listener => new Promise(resolve => listener.close(resolve));

// Different rate limits are tested through the real entry point in a fresh process.
// The application does not need a factory or test-only configuration hooks.
async function startServer(environment = {}) {
  const child = spawn(process.execPath, ['server.js'], {
    cwd: projectDirectory,
    env: {
      ...process.env,
      MONGODB_URI: mongo.getUri(),
      JWT_SECRET: secret,
      PORT: '0',
      LOG_DIR: logDir,
      ...environment
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const exit = new Promise(resolve => child.once('exit', (code, signal) => resolve({ code, signal })));
  let output = '';
  let errors = '';
  child.stderr.on('data', chunk => { errors += chunk; });

  const origin = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('server.js startup timed out')), 15000);
    function finish(error, url) {
      clearTimeout(timer);
      child.removeListener('error', failed);
      child.removeListener('exit', stopped);
      if (error) reject(error);
      else resolve(url);
    }
    function failed(error) { finish(error); }
    function stopped() { finish(new Error('server.js stopped before listening: ' + errors)); }
    child.once('error', failed);
    child.once('exit', stopped);
    child.stdout.on('data', chunk => {
      output += chunk;
      const match = output.match(/http:\/\/localhost:(\d+)/);
      if (match) finish(null, 'http://127.0.0.1:' + match[1]);
    });
  }).catch(error => {
    child.kill('SIGTERM');
    throw error;
  });

  return {
    base: origin,
    async stop() {
      child.kill('SIGTERM');
      const timer = setTimeout(() => child.kill('SIGKILL'), 10000);
      try {
        const result = await exit;
        assert.equal(result.code, 0, 'server.js must shut down cleanly: ' + errors);
        assert.equal(result.signal, null);
      } finally {
        clearTimeout(timer);
      }
    }
  };
}

const errorIs = (response, status, code) => {
  assert.equal(response.status, status);
  assert.equal(response.data.success, false);
  assert.equal(response.data.error.code, code);
  assert.equal(typeof response.data.requestId, 'string');
};

before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();
  process.env.JWT_SECRET = secret;
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.AUTH_RATE_LIMIT = '200';
  process.env.API_RATE_LIMIT = '1000';
  process.env.RATE_WINDOW_MS = '900000';
  process.env.TRUST_PROXY_HOPS = '0';
  process.env.LOG_DIR = logDir;
  process.env.UPLOAD_DIR = path.join(logDir, 'photos');
  process.env.CORS_ORIGIN = 'http://localhost:4173';
  await connectDatabase(mongo.getUri());
  const app = require('../server');
  ({ server, base } = await listen(app));
});
after(async () => {
  if (server) await close(server);
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
  fs.rmSync(logDir, { recursive: true, force: true });
});

test('health check and Helmet headers', async () => {
  const response = await request('GET', '/health');
  assert.equal(response.status, 200);
  assert.equal(response.data.database, 'connected');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.equal(response.headers.get('x-powered-by'), null);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});
test('signup creates two separate users, hides passwords and stores bcrypt hashes', async () => {
  const a = await request('POST', '/api/v1/user/signup', accountA);
  const b = await request('POST', '/api/v1/user/signup', accountB);
  assert.equal(a.status, 201); assert.equal(b.status, 201);
  userA = a.data.data.user._id; userB = b.data.data.user._id;
  assert.equal(a.data.data.user.password, undefined);
  assert.equal(b.data.data.user.password, undefined);
  const stored = await User.findById(userA).select('+password');
  assert.notEqual(stored.password, accountA.password);
  assert.match(stored.password, /^\$2[aby]\$12\$/);
  assert.ok(await bcrypt.compare(accountA.password, stored.password));
  assert.ok(stored.created_at); assert.ok(stored.updated_at);
});
test('duplicate username and email return 409', async () => {
  errorIs(await request('POST', '/api/v1/user/signup', { ...accountA, email: 'different@example.test' }), 409, 'USER_EXISTS');
  errorIs(await request('POST', '/api/v1/user/signup', { ...accountA, username: 'different' }), 409, 'USER_EXISTS');
});
test('case/whitespace normalization still enforces unique usernames', async () => {
  errorIs(await request('POST', '/api/v1/user/signup', { ...accountA, username: ' TEST_USER_A ', email: 'another@example.test' }), 409, 'USER_EXISTS');
});
for (const [name, body] of [
  ['missing fields', {}], ['invalid email', { ...accountA, email: 'invalid' }],
  ['weak password', { ...accountA, password: 'weak' }], ['invalid username', { ...accountA, username: '$admin' }],
  ['object injection', { ...accountA, username: { $ne: null } }], ['unexpected field', { ...accountA, admin: true }],
  ['oversized password', { ...accountA, password: 'Aa1' + 'é'.repeat(36) }]
]) test('signup rejects ' + name, async () => errorIs(await request('POST', '/api/v1/user/signup', body), 400, 'VALIDATION_ERROR'));
test('login with username and email returns a signed JWT and no password', async () => {
  const a = await request('POST', '/api/v1/user/login', { username: accountA.username, password: accountA.password });
  const b = await request('POST', '/api/v1/user/login', { email: accountB.email, password: accountB.password });
  assert.equal(a.status, 200); assert.equal(b.status, 200);
  tokenA = a.data.data.token; tokenB = b.data.data.token;
  const decoded = jwt.verify(tokenA, secret, { algorithms: ['HS256'], issuer: 'comp3123-assignment2', audience: 'employee-api' });
  assert.equal(decoded.sub, userA); assert.ok(decoded.exp > decoded.iat);
  assert.equal(a.data.data.user.password, undefined);
});
test('invalid and absent accounts receive the same generic 401', async () => {
  const a = await request('POST', '/api/v1/user/login', { username: accountA.username, password: 'WrongPassword1' });
  const b = await request('POST', '/api/v1/user/login', { username: 'unknown_user', password: 'WrongPassword1' });
  errorIs(a, 401, 'INVALID_CREDENTIALS'); errorIs(b, 401, 'INVALID_CREDENTIALS');
  assert.equal(a.data.error.message, b.data.error.message);
});
for (const body of [{}, { username: accountA.username }, { username: accountA.username, email: accountA.email, password: accountA.password }, { username: { $ne: '' }, password: accountA.password }]) {
  test('login rejects invalid credentials shape: ' + JSON.stringify(Object.keys(body)), async () => errorIs(await request('POST', '/api/v1/user/login', body), 400, 'VALIDATION_ERROR'));
}
test('all five employee operations require a Bearer token', async () => {
  for (const [method, url, body] of [
    ['GET', '/api/v1/emp/employees'], ['POST', '/api/v1/emp/employees', employee],
    ['GET', '/api/v1/emp/employees/000000000000000000000001'],
    ['PUT', '/api/v1/emp/employees/000000000000000000000001', employee],
    ['DELETE', '/api/v1/emp/employees?eid=000000000000000000000001']
  ]) errorIs(await request(method, url, body), 401, 'TOKEN_REQUIRED');
});
test('invalid, expired, wrong-signature and wrong-audience tokens are rejected', async () => {
  const makeToken = options => jwt.sign({}, secret, { subject: userA, issuer: 'comp3123-assignment2', audience: 'employee-api', ...options });
  errorIs(await request('GET', '/api/v1/emp/employees', undefined, 'invalid-token'), 401, 'TOKEN_INVALID');
  errorIs(await request('GET', '/api/v1/emp/employees', undefined, makeToken({ expiresIn: -1 })), 401, 'TOKEN_EXPIRED');
  errorIs(await request('GET', '/api/v1/emp/employees', undefined, jwt.sign({}, 'wrong-secret', { subject: userA })), 401, 'TOKEN_INVALID');
  errorIs(await request('GET', '/api/v1/emp/employees', undefined, makeToken({ audience: 'wrong-api' })), 401, 'TOKEN_INVALID');
});
test('create employees for A and B with server-assigned relationships', async () => {
  const a = await request('POST', '/api/v1/emp/employees', employee, tokenA);
  const b = await request('POST', '/api/v1/emp/employees', { ...employee, email: 'employee-b@example.test' }, tokenB);
  assert.equal(a.status, 201); assert.equal(b.status, 201);
  employeeA = a.data.data.employee._id; employeeB = b.data.data.employee._id;
  assert.equal(a.data.data.employee.user, userA); assert.equal(b.data.data.employee.user, userB);
  const stored = await Employee.findById(employeeA).populate('user');
  assert.equal(stored.user.username, accountA.username);
  assert.ok(stored.created_at); assert.ok(stored.updated_at);
});
test('each list contains only that user\'s employees', async () => {
  const a = await request('GET', '/api/v1/emp/employees', undefined, tokenA);
  const b = await request('GET', '/api/v1/emp/employees', undefined, tokenB);
  assert.equal(a.status, 200); assert.equal(b.status, 200);
  assert.deepEqual(a.data.data.employees.map(e => e._id), [employeeA]);
  assert.deepEqual(b.data.data.employees.map(e => e._id), [employeeB]);
});
test('owners can retrieve their employee', async () => {
  const response = await request('GET', '/api/v1/emp/employees/' + employeeA, undefined, tokenA);
  assert.equal(response.status, 200); assert.equal(response.data.data.employee._id, employeeA);
});
for (const [label, ownToken, foreignEmployee] of [['A to B', () => tokenA, () => employeeB], ['B to A', () => tokenB, () => employeeA]]) {
  for (const method of ['GET', 'PUT', 'DELETE']) {
    test(`cross-user ${method} ${label} returns 403 and does not change data`, async () => {
      const before = (await Employee.findById(foreignEmployee()).lean());
      const url = method === 'DELETE' ? '/api/v1/emp/employees?eid=' + foreignEmployee() : '/api/v1/emp/employees/' + foreignEmployee();
      errorIs(await request(method, url, method === 'PUT' ? { ...employee, salary: 1 } : undefined, ownToken()), 403, 'FORBIDDEN');
      assert.deepEqual(await Employee.findById(foreignEmployee()).lean(), before);
    });
  }
}
for (const [name, body] of [
  ['missing fields', {}], ['invalid email', { ...employee, email: 'bad' }], ['string salary', { ...employee, salary: '65000' }],
  ['negative salary', { ...employee, salary: -1 }], ['zero salary', { ...employee, salary: 0 }],
  ['invalid calendar date', { ...employee, date_of_joining: '2026-02-30' }],
  ['client-supplied owner', { ...employee, user: () => userB }], ['operator injection', { ...employee, $set: { salary: 1 } }]
]) test('employee validation rejects ' + name, async () => {
  const input = { ...body }; if (typeof input.user === 'function') input.user = input.user();
  errorIs(await request('POST', '/api/v1/emp/employees', input, tokenA), 400, 'VALIDATION_ERROR');
});
test('invalid IDs and unexpected query filters return 400', async () => {
  errorIs(await request('GET', '/api/v1/emp/employees/not-an-id', undefined, tokenA), 400, 'VALIDATION_ERROR');
  errorIs(await request('DELETE', '/api/v1/emp/employees?eid=bad', undefined, tokenA), 400, 'VALIDATION_ERROR');
  errorIs(await request('DELETE', '/api/v1/emp/employees', undefined, tokenA), 400, 'VALIDATION_ERROR');
  errorIs(await request('GET', '/api/v1/emp/employees?user=' + userB, undefined, tokenA), 400, 'VALIDATION_ERROR');
  errorIs(await request('DELETE', '/api/v1/emp/employees?eid=' + employeeA + '&eid=' + employeeB, undefined, tokenA), 400, 'VALIDATION_ERROR');
});
test('valid but nonexistent IDs return 404', async () => {
  for (const method of ['GET', 'PUT', 'DELETE']) {
    const url = method === 'DELETE' ? '/api/v1/emp/employees?eid=000000000000000000000001' : '/api/v1/emp/employees/000000000000000000000001';
    errorIs(await request(method, url, method === 'PUT' ? employee : undefined, tokenA), 404, 'EMPLOYEE_NOT_FOUND');
  }
});
test('department and position search is literal, case-insensitive and owner scoped', async () => {
  const endpoint = '/api/v1/emp/employees/search';
  for (const [token, id] of [[tokenA, employeeA], [tokenB, employeeB]]) {
    for (const query of ['department=engiNEER', 'position=veloP', 'department=engi&position=vel']) {
      const response = await request('GET', endpoint + '?' + query, undefined, token);
      assert.equal(response.status, 200);
      assert.deepEqual(response.data.data.employees.map(record => record._id), [id]);
    }
  }
  for (const query of ['department=Design', 'department=Engineering&position=Director', 'position=.']) {
    const response = await request('GET', endpoint + '?' + query, undefined, tokenA);
    assert.equal(response.status, 200);
    assert.deepEqual(response.data.data.employees, []);
  }
  errorIs(await request('GET', endpoint, undefined, tokenA), 400, 'VALIDATION_ERROR');
});

test('photo create, protected read, replacement and deletion stay consistent on disk', async () => {
  const endpoint = '/api/v1/emp/employees';
  const png = await require('sharp')({
    create: { width: 8, height: 8, channels: 3, background: '#3e7162' }
  }).png().toBuffer();
  const fields = { ...employee, first_name: 'Photo', email: 'photo@example.test' };
  function formWith(bytes, type, name) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    form.append('profile_picture', new Blob([bytes], { type }), name);
    return form;
  }
  const upload = (method, url, form) => fetch(base + url, {
    method, headers: { Authorization: 'Bearer ' + tokenA }, body: form
  });
  const atLimit = Buffer.alloc(2 * 1024 * 1024);
  png.copy(atLimit);
  const created = await upload('POST', endpoint, formWith(atLimit, 'image/png', 'portrait.png'));
  assert.equal(created.status, 201);
  const first = (await created.json()).data.employee;
  const savedName = url => path.join(process.env.UPLOAD_DIR, path.basename(url));
  const portrait = await fetch(base + first.profile_picture, { headers: { Authorization: 'Bearer ' + tokenA } });
  assert.equal(portrait.status, 200);
  assert.equal(portrait.headers.get('content-type'), 'image/webp');
  assert.equal((await require('sharp')(Buffer.from(await portrait.arrayBuffer())).metadata()).format, 'webp');
  assert.equal((await fetch(base + first.profile_picture)).status, 401);
  assert.equal((await fetch(base + first.profile_picture, { headers: { Authorization: 'Bearer ' + tokenB } })).status, 404);
  const recordURL = endpoint + '/' + first._id;
  const rejected = await upload('PUT', recordURL, formWith(Buffer.from('plain text'), 'text/plain', 'notes.txt'));
  assert.equal(rejected.status, 400);
  const oversized = await upload('PUT', recordURL, formWith(Buffer.alloc(2 * 1024 * 1024 + 1), 'image/png', 'large.png'));
  assert.equal(oversized.status, 413);
  const unchanged = await request('GET', recordURL, undefined, tokenA);
  assert.equal(unchanged.data.data.employee.profile_picture, first.profile_picture);
  const replaced = await upload('PUT', recordURL, formWith(png, 'image/png', 'second.png'));
  assert.equal(replaced.status, 200);
  const second = (await replaced.json()).data.employee;
  assert.notEqual(first.profile_picture, second.profile_picture);
  assert.equal(fs.existsSync(savedName(first.profile_picture)), false);
  assert.equal(fs.existsSync(savedName(second.profile_picture)), true);
  assert.equal((await request('DELETE', endpoint + '?eid=' + first._id, undefined, tokenA)).status, 204);
  assert.equal(fs.existsSync(savedName(second.profile_picture)), false);
});

test('CORS exposes the retry header only to the configured frontend origin', async () => {
  const response = await fetch(base + '/health', { headers: { Origin: process.env.CORS_ORIGIN } });
  assert.equal(response.headers.get('access-control-allow-origin'), process.env.CORS_ORIGIN);
  assert.match(response.headers.get('access-control-expose-headers'), /Retry-After/i);
  const other = await fetch(base + '/health', { headers: { Origin: 'http://localhost:7001' } });
  assert.equal(other.headers.get('access-control-allow-origin'), null);
});

test('PUT persists changes while retaining the owner', async () => {
  const response = await request('PUT', '/api/v1/emp/employees/' + employeeA, { ...employee, salary: 70000 }, tokenA);
  assert.equal(response.status, 200); assert.equal(response.data.data.employee.salary, 70000);
  const stored = await Employee.findById(employeeA);
  assert.equal(stored.salary, 70000); assert.equal(stored.user.toString(), userA);
});
test('PUT cannot transfer ownership or accept partial/invalid updates', async () => {
  errorIs(await request('PUT', '/api/v1/emp/employees/' + employeeA, { ...employee, user: userB }, tokenA), 400, 'VALIDATION_ERROR');
  errorIs(await request('PUT', '/api/v1/emp/employees/' + employeeA, { salary: 100 }, tokenA), 400, 'VALIDATION_ERROR');
  errorIs(await request('PUT', '/api/v1/emp/employees/' + employeeA, { ...employee, salary: -2 }, tokenA), 400, 'VALIDATION_ERROR');
});
test('DELETE returns exactly 204 with no body and later GET is 404', async () => {
  const response = await request('DELETE', '/api/v1/emp/employees?eid=' + employeeA, undefined, tokenA);
  assert.equal(response.status, 204); assert.equal(response.text, '');
  errorIs(await request('GET', '/api/v1/emp/employees/' + employeeA, undefined, tokenA), 404, 'EMPLOYEE_NOT_FOUND');
  assert.equal(await Employee.countDocuments({ _id: employeeB }), 1);
});
test('malformed JSON, oversized bodies and unsupported routes are handled consistently', async () => {
  errorIs(await request('POST', '/api/v1/user/login', '{bad json'), 400, 'INVALID_JSON');
  errorIs(await request('POST', '/api/v1/user/login', JSON.stringify({ value: 'x'.repeat(17000) })), 413, 'BODY_TOO_LARGE');
  errorIs(await request('GET', '/not-a-route'), 404, 'ROUTE_NOT_FOUND');
});
test('auth rate limiter returns 429 with Retry-After and cannot be bypassed by spoofing X-Forwarded-For', async () => {
  const limited = await startServer({ AUTH_RATE_LIMIT: '2', API_RATE_LIMIT: '100' });
  try {
    for (let i = 0; i < 2; i++) assert.equal((await request('POST', '/api/v1/user/login', {}, undefined, limited.base)).status, 400);
    const response = await request('POST', '/api/v1/user/login', {}, undefined, limited.base, { 'X-Forwarded-For': '198.51.100.2' });
    errorIs(response, 429, 'AUTH_RATE_LIMIT');
    assert.ok(Number(response.headers.get('retry-after')) > 0);
    assert.ok(response.headers.get('ratelimit'));
  } finally { await limited.stop(); }
});
test('general API rate limiter returns 429 independently of auth limiter', async () => {
  const limited = await startServer({ API_RATE_LIMIT: '1' });
  try {
    assert.equal((await request('GET', '/api/unknown', undefined, undefined, limited.base)).status, 404);
    errorIs(await request('GET', '/api/unknown', undefined, undefined, limited.base), 429, 'API_RATE_LIMIT');
  } finally { await limited.stop(); }
});
test('unexpected database failure returns a generic 500, not internal details', async () => {
  const original = Employee.find;
  Employee.find = () => { throw new Error('database-password-should-not-leak'); };
  try {
    const response = await request('GET', '/api/v1/emp/employees', undefined, tokenA);
    errorIs(response, 500, 'INTERNAL_ERROR');
    assert.equal(response.data.error.message, 'Internal server error');
    assert.ok(!response.text.includes('database-password'));
  } finally { Employee.find = original; }
});
test('deleted account JWT cannot access employees', async () => {
  // The isolated temporary database is owned entirely by this test run.
  await User.deleteOne({ _id: userB });
  errorIs(await request('GET', '/api/v1/emp/employees', undefined, tokenB), 401, 'TOKEN_INVALID');
});
test('logs contain request/security events but no passwords, JWTs, query secrets or raw exceptions', async () => {
  await request('GET', '/unknown?password=do-not-log-this');
  const content = fs.readFileSync(path.join(logDir, 'app.jsonl'), 'utf8');
  const records = content.trim().split('\n').map(line => JSON.parse(line));
  for (const event of ['request', 'signup_success', 'login_success', 'login_failure', 'authorization_failure', 'validation_failure', 'employee_created', 'employee_updated', 'employee_deleted']) {
    assert.ok(records.some(record => record.event === event), event);
  }
  for (const sensitive of [accountA.password, accountB.password, tokenA, tokenB, secret, 'do-not-log-this', 'database-password-should-not-leak']) assert.ok(!content.includes(sensitive));
  assert.ok(records.every(record => !Number.isNaN(Date.parse(record.timestamp))));
  assert.ok(records.some(record => record.event === 'request' && record.status === 409 && record.route === '/api/v1/user/signup'));
});
test('missing/placeholder JWT configuration is rejected at startup', () => {
  for (const invalidSecret of ['', 'short', 'replace-with-at-least-32-random-bytes-before-running']) {
    const result = spawnSync(process.execPath, ['-e', "require('./config/settings')"], {
      cwd: projectDirectory,
      env: { ...process.env, JWT_SECRET: invalidSecret },
      encoding: 'utf8',
      timeout: 5000
    });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /JWT_SECRET/);
  }
});
test('actual server.js boots on MongoDB, answers HTTP requests and shuts down cleanly', async () => {
  const running = await startServer();
  try {
    assert.equal((await request('GET', '/health', undefined, undefined, running.base)).status, 200);
    errorIs(await request('GET', '/api/v1/emp/employees', undefined, undefined, running.base), 401, 'TOKEN_REQUIRED');
  } finally {
    await running.stop();
  }
});
