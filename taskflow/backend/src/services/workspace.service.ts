import { query, transaction } from '../db.ts';
import { HttpError } from '../errors.ts';

export type Role = 'owner' | 'admin' | 'member';

export async function listFor(userId: string) {
  const { rows } = await query(
    `SELECT w.id, w.name, m.role FROM workspaces w
     JOIN workspace_members m ON m.workspace_id = w.id
     WHERE m.user_id = $1 ORDER BY w.created_at`,
    [userId],
  );
  return rows;
}

export function create(userId: string, name: string) {
  return transaction(async (q) => {
    const { rows } = await q('INSERT INTO workspaces (name) VALUES ($1) RETURNING id, name', [name]);
    await q(`INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, 'owner')`,
      [rows[0].id, userId]);
    return { ...rows[0], role: 'owner' };
  });
}

export async function rename(id: string, name: string) {
  const { rows } = await query('UPDATE workspaces SET name = $2 WHERE id = $1 RETURNING id, name', [id, name]);
  return rows[0];
}

export async function remove(id: string) {
  await query('DELETE FROM workspaces WHERE id = $1', [id]);
}

export async function members(workspaceId: string) {
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, m.role FROM workspace_members m
     JOIN users u ON u.id = m.user_id WHERE m.workspace_id = $1 ORDER BY m.joined_at`,
    [workspaceId],
  );
  return rows;
}

export async function roleOf(workspaceId: string, userId: string): Promise<Role | undefined> {
  const { rows } = await query(
    'SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2',
    [workspaceId, userId],
  );
  return rows[0]?.role;
}

export async function addMember(workspaceId: string, actor: Role, email: string, role: 'admin' | 'member') {
  if (role === 'admin' && actor !== 'owner') throw new HttpError(403, 'Hanya owner yang bisa menambah admin');
  const user = (await query('SELECT id FROM users WHERE email = $1', [email])).rows[0];
  if (!user) throw new HttpError(404, 'User dengan email itu belum terdaftar');
  const { rows } = await query(
    `INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING RETURNING user_id`,
    [workspaceId, user.id, role],
  );
  if (!rows[0]) throw new HttpError(409, 'User sudah menjadi member');
}

export async function changeRole(workspaceId: string, userId: string, role: 'admin' | 'member') {
  const current = await roleOf(workspaceId, userId);
  if (!current) throw new HttpError(404, 'Member tidak ditemukan');
  if (current === 'owner') throw new HttpError(403, 'Role owner tidak bisa diubah');
  await query('UPDATE workspace_members SET role = $3 WHERE workspace_id = $1 AND user_id = $2',
    [workspaceId, userId, role]);
}

export async function removeMember(workspaceId: string, actor: { id: string; role: Role }, userId: string) {
  const target = await roleOf(workspaceId, userId);
  if (!target) throw new HttpError(404, 'Member tidak ditemukan');
  if (target === 'owner') throw new HttpError(403, 'Owner tidak bisa dikeluarkan');
  const self = actor.id === userId;
  const allowed = self || actor.role === 'owner' || (actor.role === 'admin' && target === 'member');
  if (!allowed) throw new HttpError(403, 'Tidak punya akses');
  await query('DELETE FROM workspace_members WHERE workspace_id = $1 AND user_id = $2', [workspaceId, userId]);
}
