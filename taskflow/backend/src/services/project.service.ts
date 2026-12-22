import { query, transaction, type Query } from '../db.ts';
import { HttpError } from '../errors.ts';

export async function list(workspaceId: string) {
  const { rows } = await query(
    'SELECT id, name, description FROM projects WHERE workspace_id = $1 ORDER BY created_at',
    [workspaceId],
  );
  return rows;
}

/** Memastikan project milik workspace ini. lock=true mengurutkan perubahan board yang bersamaan. */
export async function find(q: Query, workspaceId: string, projectId: string, lock = false) {
  const { rows } = await q(
    `SELECT id, name, description FROM projects WHERE id = $1 AND workspace_id = $2 ${lock ? 'FOR UPDATE' : ''}`,
    [projectId, workspaceId],
  );
  if (!rows[0]) throw new HttpError(404, 'Project tidak ditemukan');
  return rows[0];
}

export function create(workspaceId: string, name: string, description: string) {
  return transaction(async (q) => {
    const project = (await q(
      'INSERT INTO projects (workspace_id, name, description) VALUES ($1, $2, $3) RETURNING id, name, description',
      [workspaceId, name, description],
    )).rows[0];
    for (const [position, column] of ['Drafting', 'In Progress', 'Review', 'Done'].entries()) {
      await q('INSERT INTO board_columns (project_id, name, position, is_done) VALUES ($1, $2, $3, $4)',
        [project.id, column, position, column === 'Done']);
    }
    return project;
  });
}

export async function board(workspaceId: string, projectId: string) {
  const project = await find(query, workspaceId, projectId);
  const columns = (await query(
    'SELECT id, name, is_done AS "isDone" FROM board_columns WHERE project_id = $1 ORDER BY position', [projectId])).rows;
  const tasks = (await query(
    `SELECT id, column_id AS "columnId", title, description, priority, assignee_id AS "assigneeId"
     FROM tasks WHERE project_id = $1 ORDER BY position`, [projectId])).rows;
  return { ...project, columns: columns.map((c) => ({ ...c, tasks: tasks.filter((t) => t.columnId === c.id) })) };
}

export async function update(workspaceId: string, projectId: string, name?: string, description?: string) {
  const { rows } = await query(
    `UPDATE projects SET name = COALESCE($3, name), description = COALESCE($4, description)
     WHERE id = $1 AND workspace_id = $2 RETURNING id, name, description`,
    [projectId, workspaceId, name ?? null, description ?? null],
  );
  if (!rows[0]) throw new HttpError(404, 'Project tidak ditemukan');
  return rows[0];
}

export async function remove(workspaceId: string, projectId: string) {
  const { rows } = await query('DELETE FROM projects WHERE id = $1 AND workspace_id = $2 RETURNING id',
    [projectId, workspaceId]);
  if (!rows[0]) throw new HttpError(404, 'Project tidak ditemukan');
}

export function addColumn(workspaceId: string, projectId: string, name: string) {
  return transaction(async (q) => {
    await find(q, workspaceId, projectId, true);
    return (await q(
      `INSERT INTO board_columns (project_id, name, position)
       SELECT $1, $2, COALESCE(MAX(position) + 1, 0) FROM board_columns WHERE project_id = $1
       RETURNING id, name`, [projectId, name])).rows[0];
  });
}

export async function renameColumn(workspaceId: string, projectId: string, columnId: string, name?: string, isDone?: boolean) {
  await find(query, workspaceId, projectId);
  const { rows } = await query(
    `UPDATE board_columns SET name = COALESCE($3, name), is_done = COALESCE($4, is_done)
     WHERE id = $1 AND project_id = $2 RETURNING id, name`,
    [columnId, projectId, name ?? null, isDone ?? null]);
  if (!rows[0]) throw new HttpError(404, 'Kolom tidak ditemukan');
  return rows[0];
}

export function removeColumn(workspaceId: string, projectId: string, columnId: string) {
  return transaction(async (q) => {
    await find(q, workspaceId, projectId, true);
    const used = await q('SELECT 1 FROM tasks WHERE column_id = $1 AND project_id = $2 LIMIT 1', [columnId, projectId]);
    if (used.rows[0]) throw new HttpError(409, 'Pindahkan dulu task di kolom ini');
    const { rows } = await q('DELETE FROM board_columns WHERE id = $1 AND project_id = $2 RETURNING id',
      [columnId, projectId]);
    if (!rows[0]) throw new HttpError(404, 'Kolom tidak ditemukan');
  });
}
