// Jalankan saat server hidup: node test/api.test.mjs  (membuat data uji dengan email acak)
import assert from 'node:assert/strict';
const base = process.env.BASE_URL ?? 'http://localhost:3000/api';
const run = Date.now().toString(36);
const mail = (n) => `${n}-${run}@test.local`;
let count = 0;

async function call(status, method, path, { token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  assert.equal(res.status, status, `${method} ${path}: ${res.status} ${text}`);
  count++;
  return text ? JSON.parse(text) : null;
}
const register = (n) => call(201, 'POST', '/auth/register', { body: { name: n, email: mail(n), password: 'password123' } });

const a = await register('ana'), b = await register('budi'), x = await register('luar');
const A = { token: a.token }, B = { token: b.token };
await call(401, 'GET', '/workspaces');
const w = await call(201, 'POST', '/workspaces', { ...A, body: { name: 'Tim A' } });
const members = `/workspaces/${w.id}/members`;
await call(404, 'GET', members, { token: x.token });
await call(201, 'POST', members, { ...A, body: { email: mail('budi') } });
await call(403, 'DELETE', `/workspaces/${w.id}`, B);

const base_ = `/workspaces/${w.id}/projects`;
const p = await call(201, 'POST', base_, { ...B, body: { name: 'Website' } });
const url = `${base_}/${p.id}`;
const board = () => call(200, 'GET', url, A);
const [c1, c2] = (await board()).columns;
const add = (title, extra) => call(201, 'POST', `${url}/tasks`, { ...A, body: { columnId: c1.id, title, ...extra } });
const t1 = await add('satu'), t2 = await add('dua'), t3 = await add('tiga', { assigneeId: b.user.id, priority: 'high' });

const titles = async (i) => (await board()).columns[i].tasks.map((t) => t.title).join();
const move = (task, column, position, status = 204) =>
  call(status, 'POST', `${url}/tasks/${task.id}/move`, { ...B, body: { columnId: column.id, position } });
await move(t3, c1, 0);
assert.equal(await titles(0), 'tiga,satu,dua');
await move(t1, c2, 99);
assert.equal(await titles(0), 'tiga,dua');
assert.equal(await titles(1), 'satu');
await move(t2, c2, 0);
assert.equal(await titles(1), 'dua,satu');
await move(t2, c2, -1, 400);

await call(400, 'PATCH', `${url}/tasks/${t1.id}`, { ...A, body: { assigneeId: x.user.id } });
await call(400, 'PATCH', `${url}/tasks/${t1.id}`, { ...A, body: { priority: 'asal' } });
const edited = await call(200, 'PATCH', `${url}/tasks/${t3.id}`, { ...A, body: { title: 'tiga baru' } });
assert.equal(edited.assigneeId, b.user.id);
assert.equal(edited.priority, 'high');

// Orang luar tidak bisa menembus lewat workspace miliknya sendiri
const w2 = await call(201, 'POST', '/workspaces', { token: x.token, body: { name: 'Lain' } });
await call(404, 'GET', url, { token: x.token });
await call(404, 'GET', `/workspaces/${w2.id}/projects/${p.id}`, { token: x.token });

const tu = `${url}/tasks/${t3.id}`;
await call(200, 'PATCH', tu, { ...A, body: { dueAt: '2027-01-01T10:00:00Z', remindAt: '2020-01-01T00:00:00Z' } });
const rem = `/workspaces/${w.id}/reminders`;
assert.equal((await call(200, 'GET', rem, B)).length, 1);
assert.equal((await call(200, 'GET', rem, A)).length, 0);
await call(404, 'POST', `${rem}/${t3.id}/dismiss`, A);
await call(204, 'POST', `${rem}/${t3.id}/dismiss`, B);
await call(201, 'POST', `${tu}/comments`, { ...A, body: { body: 'halo' } });
await call(400, 'POST', `${tu}/comments`, { ...A, body: { body: '  ' } });
const upload = await fetch(`${base}${tu}/attachments?name=a.bin`, { method: 'POST',
  headers: { Authorization: `Bearer ${a.token}`, 'Content-Type': 'application/octet-stream' }, body: new Uint8Array([0, 1, 255]) });
assert.equal(upload.status, 201);
const d = await call(200, 'GET', tu, B);
assert.equal(d.comments[0].body, 'halo');
assert.ok(d.activity.length >= 3);
const file = `${tu}/attachments/${d.attachments[0].id}`;
const got = await fetch(base + file, { headers: { Authorization: `Bearer ${b.token}` } });
assert.deepEqual([...new Uint8Array(await got.arrayBuffer())], [0, 1, 255]);
await call(404, 'GET', file, { token: x.token });
await call(403, 'DELETE', file, B);
await call(403, 'DELETE', `${tu}/comments/${d.comments[0].id}`, B);
await call(204, 'DELETE', file, A);
assert.ok((await call(200, 'GET', `${url}/activity`, B)).length > 5);

const stats = await call(200, 'GET', `${url}/analytics`, A);
assert.equal(stats.total, 3);
assert.equal(stats.done, 0);
await call(200, 'PATCH', `${url}/columns/${c2.id}`, { ...A, body: { isDone: true } });
assert.equal((await call(200, 'GET', `${url}/analytics`, A)).done, 2);
await call(404, 'GET', `${url}/analytics`, { token: x.token });
await call(200, 'GET', '/health');

await call(409, 'DELETE', `${url}/columns/${c1.id}`, A);
await call(403, 'DELETE', url, B);
await call(204, 'DELETE', `${members}/${b.user.id}`, A);
assert.equal((await board()).columns[0].tasks[0].assigneeId, null);
await call(404, 'GET', url, B);
await call(204, 'DELETE', `${url}/tasks/${t2.id}`, A);
await call(204, 'DELETE', url, A);
console.log(`OK: ${count} request lolos`);
