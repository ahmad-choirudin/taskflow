import { query, type Query } from '../db.ts';

export async function log(q: Query, projectId: string, taskId: string, userId: string, message: string) {
  await q('INSERT INTO activity (project_id, task_id, user_id, message) VALUES ($1, $2, $3, $4)',
    [projectId, taskId, userId, message]);
}

export async function list(projectId: string, taskId: string | null = null) {
  const { rows } = await query(
    `SELECT a.id, a.message, a.created_at AS "createdAt", u.name AS "userName"
     FROM activity a LEFT JOIN users u ON u.id = a.user_id
     WHERE a.project_id = $1 AND ($2::uuid IS NULL OR a.task_id = $2)
     ORDER BY a.id DESC LIMIT 50`,
    [projectId, taskId],
  );
  return rows;
}
