import { query, transaction, type Query } from '../db.ts';
import { HttpError } from '../errors.ts';
import * as activity from './activity.service.ts';
import type { Role } from './workspace.service.ts';

export interface TaskRef { workspaceId: string; projectId: string; taskId: string }
export interface Actor { id: string; role: Role }

/** Semua akses komentar/file lewat sini: task harus milik project dan workspace tersebut. */
async function assertTask(q: Query, ref: TaskRef, lock = false) {
  const { rows } = await q(
    `SELECT title FROM tasks WHERE id = $1 AND project_id = $2 AND workspace_id = $3 ${lock ? 'FOR UPDATE' : ''}`,
    [ref.taskId, ref.projectId, ref.workspaceId]);
  if (!rows[0]) throw new HttpError(404, 'Task tidak ditemukan');
  return rows[0].title as string;
}

export async function detail(ref: TaskRef) {
  await assertTask(query, ref);
  const comments = (await query(
    `SELECT c.id, c.body, c.user_id AS "userId", u.name AS "userName", c.created_at AS "createdAt"
     FROM comments c LEFT JOIN users u ON u.id = c.user_id WHERE c.task_id = $1 ORDER BY c.created_at`,
    [ref.taskId])).rows;
  const attachments = (await query(
    `SELECT id, name, size, user_id AS "userId" FROM attachments WHERE task_id = $1 ORDER BY created_at`,
    [ref.taskId])).rows;
  return { comments, attachments, activity: await activity.list(ref.projectId, ref.taskId) };
}

export function addComment(ref: TaskRef, actor: Actor, body: string) {
  return transaction(async (q) => {
    const title = await assertTask(q, ref);
    await q('INSERT INTO comments (task_id, user_id, body) VALUES ($1, $2, $3)', [ref.taskId, actor.id, body]);
    await activity.log(q, ref.projectId, ref.taskId, actor.id, `mengomentari "${title}"`);
  });
}

export function addAttachment(ref: TaskRef, actor: Actor, name: string, data: Buffer) {
  return transaction(async (q) => {
    const title = await assertTask(q, ref, true);
    const total = (await q('SELECT count(*)::int AS n FROM attachments WHERE task_id = $1', [ref.taskId])).rows[0];
    if (Number(total.n) >= 10) throw new HttpError(409, 'Maksimal 10 file per task');
    await q(`INSERT INTO attachments (task_id, user_id, name, size, data) VALUES ($1, $2, $3, $4, decode($5, 'base64'))`,
      [ref.taskId, actor.id, name, data.length, data.toString('base64')]);
    await activity.log(q, ref.projectId, ref.taskId, actor.id, `melampirkan ${name} di "${title}"`);
  });
}

export async function download(ref: TaskRef, id: string) {
  await assertTask(query, ref);
  const { rows } = await query(
    `SELECT name, encode(data, 'base64') AS data FROM attachments WHERE id = $1 AND task_id = $2`, [id, ref.taskId]);
  if (!rows[0]) throw new HttpError(404, 'File tidak ditemukan');
  return { name: rows[0].name as string, data: Buffer.from(rows[0].data, 'base64') };
}

/** Hapus komentar atau file: hanya pemiliknya, admin, atau owner. */
export async function remove(table: 'comments' | 'attachments', ref: TaskRef, actor: Actor, id: string) {
  await assertTask(query, ref);
  const item = (await query(`SELECT user_id FROM ${table} WHERE id = $1 AND task_id = $2`, [id, ref.taskId])).rows[0];
  if (!item) throw new HttpError(404, 'Data tidak ditemukan');
  if (item.user_id !== actor.id && actor.role === 'member') throw new HttpError(403, 'Tidak punya akses');
  await query(`DELETE FROM ${table} WHERE id = $1`, [id]);
}

// Reminder diterima assignee; kalau belum ada assignee, pembuat task.
export async function reminders(workspaceId: string, userId: string) {
  const { rows } = await query(
    `SELECT id, project_id AS "projectId", title, due_at AS "dueAt" FROM tasks
     WHERE workspace_id = $1 AND COALESCE(assignee_id, created_by) = $2 AND remind_at <= now()
       AND NOT EXISTS (SELECT 1 FROM board_columns c WHERE c.id = tasks.column_id AND c.is_done)
     ORDER BY remind_at LIMIT 20`, [workspaceId, userId]);
  return rows;
}

export async function dismiss(workspaceId: string, userId: string, taskId: string) {
  const { rows } = await query(
    `UPDATE tasks SET remind_at = NULL
     WHERE id = $1 AND workspace_id = $2 AND COALESCE(assignee_id, created_by) = $3 RETURNING id`,
    [taskId, workspaceId, userId]);
  if (!rows[0]) throw new HttpError(404, 'Reminder tidak ditemukan');
}
