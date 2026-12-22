import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { query } from '../db.ts';
import { HttpError } from '../errors.ts';

const derive = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt, 64)).toString('hex')}`;
}

async function verifyPassword(password: string, stored: string) {
  const [salt, key] = stored.split(':');
  const actual = await derive(password, Buffer.from(salt, 'hex'), 64);
  return timingSafeEqual(actual, Buffer.from(key, 'hex'));
}

async function createSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const days = Number(process.env.SESSION_DAYS) || 7;
  await query('DELETE FROM sessions WHERE expires_at < now()');
  await query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + make_interval(days => $3))`,
    [sha256(token), userId, days],
  );
  return token;
}

export async function register(name: string, email: string, password: string) {
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING RETURNING id, name, email`,
    [name, email, await hashPassword(password)],
  );
  if (!rows[0]) throw new HttpError(409, 'Email sudah terdaftar');
  return { user: rows[0], token: await createSession(rows[0].id) };
}

export async function login(email: string, password: string) {
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  if (!rows[0] || !(await verifyPassword(password, rows[0].password_hash))) {
    throw new HttpError(401, 'Email atau password salah');
  }
  const { id, name } = rows[0];
  return { user: { id, name, email }, token: await createSession(id) };
}

export async function userFromToken(token: string) {
  const { rows } = await query(
    `SELECT u.id, u.name, u.email FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  return rows[0] as { id: string; name: string; email: string } | undefined;
}

export async function logout(token: string) {
  await query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
}
