import { transaction, type Query } from '../db.ts';
import { HttpError } from '../errors.ts';
import { log } from './activity.service.ts';
import { find as findProject } from './project.service.ts';

export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export interface TaskFields {
  title?: string;
  description?: string;
  priority?: Priority;
  assigneeId?: string | null;
  dueAt?: string | null;
  remindAt?: string | null;
}

const columnsSql = `id, column_id AS "columnId", title, description, priority, assignee_id AS "assigneeId",
  due_at AS "dueAt", remind_at AS "remindAt"`;

async function assertColumn(q: Query, projectId: string, columnId: string) {
  const { rows } = await q('SELECT 1 FROM board_columns WHERE id = $1 AND project_id = $2', [columnId, projectId]);
  if (!rows[0]) throw new HttpError(404, 'Kolom tidak ditemukan');
}

async function assertAssignee(q: Query, workspaceId: string, userId?: string | null) {
  if (!userId) return;
  const { rows } = await q('SELECT 1 FROM workspace_members WHERE workspace_id = $1 AND user_id = $2',
    [workspaceId, userId]);
  if (!rows[0]) throw new HttpError(400, 'Assignee bukan member workspace');
}

async function findTask(q: Query, projectId: string, taskId: string) {
  const { rows } = await q(`SELECT ${columnsSql} FROM tasks WHERE id = $1 AND project_id = $2`, [taskId, projectId]);
  if (!rows[0]) throw new HttpError(404, 'Task tidak ditemukan');
  return rows[0];
}

async function idsIn(q: Query, columnId: string): Promise<string[]> {
  const { rows } = await q('SELECT id FROM tasks WHERE column_id = $1 ORDER BY position', [columnId]);
  return rows.map((r) => r.id);
}

/** Menulis ulang posisi 0..n-1 sesuai urutan array. */
async function reorder(q: Query, ids: string[]) {
  await q(
    `UPDATE tasks SET position = o.n - 1
     FROM jsonb_array_elements_text($1::jsonb) WITH ORDINALITY AS o(id, n)
     WHERE tasks.id = o.id::uuid`,
    [JSON.stringify(ids)],
  );
}

export function create(workspaceId: string, projectId: string, userId: string,
  columnId: string, fields: TaskFields & { title: string }) {
  return transaction(async (q) => {
    await findProject(q, workspaceId, projectId, true);
    await assertColumn(q, projectId, columnId);
    await assertAssignee(q, workspaceId, fields.assigneeId);
    const position = (await idsIn(q, columnId)).length;
    const { rows } = await q(
      `INSERT INTO tasks (workspace_id, project_id, column_id, title, description, priority, assignee_id, position, created_by, due_at, remind_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING ${columnsSql}`,
      [workspaceId, projectId, columnId, fields.title, fields.description ?? '', fields.priority ?? 'medium',
        fields.assigneeId ?? null, position, userId,
        fields.dueAt ?? null, fields.remindAt ?? null],
    );
    await log(q, projectId, rows[0].id, userId, `membuat task "${fields.title}"`);
    return rows[0];
  });
}

export function update(workspaceId: string, projectId: string, userId: string, taskId: string, fields: TaskFields) {
  return transaction(async (q) => {
    await findProject(q, workspaceId, projectId, true);
    const task = await findTask(q, projectId, taskId);
    const next = { ...task, ...fields };
    if (fields.assigneeId !== undefined) await assertAssignee(q, workspaceId, fields.assigneeId);
    const { rows } = await q(
      `UPDATE tasks SET title = $2, description = $3, priority = $4, assignee_id = $5, due_at = $6, remind_at = $7, updated_at = now()
       WHERE id = $1 RETURNING ${columnsSql}`,
      [taskId, next.title, next.description, next.priority, next.assigneeId, next.dueAt, next.remindAt],
    );
    await log(q, projectId, taskId, userId, `mengubah task "${next.title}"`);
    return rows[0];
  });
}

export function move(workspaceId: string, projectId: string, userId: string, taskId: string, columnId: string, position: number) {
  return transaction(async (q) => {
    await findProject(q, workspaceId, projectId, true);
    const task = await findTask(q, projectId, taskId);
    await assertColumn(q, projectId, columnId);
    const target = (await idsIn(q, columnId)).filter((id) => id !== task.id);
    target.splice(position, 0, task.id);
    await q('UPDATE tasks SET column_id = $2, updated_at = now() WHERE id = $1', [taskId, columnId]);
    await reorder(q, target);
    if (task.columnId !== columnId) {
      await reorder(q, await idsIn(q, task.columnId));
      const column = (await q('SELECT name FROM board_columns WHERE id = $1', [columnId])).rows[0];
      await log(q, projectId, taskId, userId, `memindahkan "${task.title}" ke ${column.name}`);
    }
  });
}

export function remove(workspaceId: string, projectId: string, userId: string, taskId: string) {
  return transaction(async (q) => {
    await findProject(q, workspaceId, projectId, true);
    const task = await findTask(q, projectId, taskId);
    await q('DELETE FROM tasks WHERE id = $1', [taskId]);
    await reorder(q, await idsIn(q, task.columnId));
    await log(q, projectId, taskId, userId, `menghapus task "${task.title}"`);
  });
}
