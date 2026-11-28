const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

// We can set DATABASE_PATH before requiring database/app or mock it
// But better yet, let's test app endpoints with a temp database.
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eventhub-test-'));
process.env.DATABASE_PATH = path.join(tempDir, 'test.db');

const { openDatabase } = require('../src/data/database');
const { seedDatabase } = require('../src/data/seed');
const { app } = require('../src/server');

// Setup test database
const db = openDatabase(process.env.DATABASE_PATH);
seedDatabase(db);
db.close();

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((resolve) => {
    server.close(resolve);
  });
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('AC-16 A visitor who opens /events without signing in is redirected to /login', async () => {
  const res = await fetch(`${baseUrl}/events`, { redirect: 'manual' });
  assert.equal(res.status, 302);
  assert.equal(new URL(res.headers.get('location'), baseUrl).pathname, '/login');
});

test('AC-19 A visitor who requests /api/events without a session receives HTTP 401 and no event data', async () => {
  const res = await fetch(`${baseUrl}/api/events`);
  assert.equal(res.status, 401);
  const data = await res.json();
  assert.ok(data.error);
});

test('AC-1 & AC-3 valid credentials allow sign-in and redirect to events / API success', async () => {
  // Login
  const loginRes = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'student@example.com', password: 'password123' }),
    redirect: 'manual'
  });
  assert.equal(loginRes.status, 200);
  const loginData = await loginRes.json();
  assert.equal(loginData.success, true);
  assert.equal(loginData.user.email, 'student@example.com');

  // Extract session cookie
  const cookie = loginRes.headers.get('set-cookie');
  assert.ok(cookie);

  // AC-17 / AC-3: signed-in member sees upcoming events
  const eventsRes = await fetch(`${baseUrl}/api/events`, {
    headers: { Cookie: cookie }
  });
  assert.equal(eventsRes.status, 200);
  const eventsData = await eventsRes.json();
  assert.equal(eventsData.events.length, 3);
  assert.equal(eventsData.events[0].title, 'Winter Coding Meetup');
  assert.ok(eventsData.events[0].event_date);
  assert.ok(eventsData.events[0].location);
  assert.ok(eventsData.events[0].max_capacity);
});

test('AC-2 A user who enters an incorrect password sees an error and receives no authenticated session', async () => {
  const res = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'student@example.com', password: 'wrongpassword' })
  });
  assert.equal(res.status, 401);
  const data = await res.json();
  assert.ok(data.error);
});

test('AC-18 Deleting one seeded event from database and reloading events removes that event', async () => {
  // Login first
  const loginRes = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'student@example.com', password: 'password123' })
  });
  const cookie = loginRes.headers.get('set-cookie');

  // Delete one event directly in database
  const dbConn = openDatabase(process.env.DATABASE_PATH);
  const event = dbConn.prepare('SELECT id FROM events LIMIT 1').get();
  dbConn.prepare('DELETE FROM events WHERE id = ?').run(event.id);
  dbConn.close();

  // Fetch events via API
  const eventsRes = await fetch(`${baseUrl}/api/events`, {
    headers: { Cookie: cookie }
  });
  const data = await eventsRes.json();
  assert.equal(data.events.length, 2);
  assert.equal(data.events.every(e => e.id !== event.id), true);
});

test('AC-20 A member who signs out is redirected to /login and cannot reopen the protected events page', async () => {
  // Login
  const loginRes = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'student@example.com', password: 'password123' })
  });
  const cookie = loginRes.headers.get('set-cookie');

  // Sign out
  const logoutRes = await fetch(`${baseUrl}/api/logout`, {
    method: 'POST',
    headers: { Cookie: cookie }
  });
  assert.equal(logoutRes.status, 200);

  // Try accessing /events
  const eventsRes = await fetch(`${baseUrl}/events`, {
    headers: { Cookie: cookie },
    redirect: 'manual'
  });
  assert.equal(eventsRes.status, 302);
  assert.equal(new URL(eventsRes.headers.get('location'), baseUrl).pathname, '/login');
});
