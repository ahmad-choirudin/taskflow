import { query } from '../db.ts';
import { find } from './project.service.ts';

export async function summary(workspaceId: string, projectId: string) {
  await find(query, workspaceId, projectId);
  const from = 'FROM tasks t JOIN board_columns c ON c.id = t.column_id WHERE t.project_id = $1';
  const group = async (label: string, join = '') => (await query(
    `SELECT ${label} AS label, count(*)::int AS count FROM tasks t JOIN board_columns c ON c.id = t.column_id ${join}
     WHERE t.project_id = $1 GROUP BY 1 ORDER BY 2 DESC`, [projectId])).rows
    .map((r) => ({ label: r.label as string, count: Number(r.count) }));
  const totals = (await query(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE c.is_done)::int AS done,
            count(*) FILTER (WHERE NOT c.is_done AND t.due_at < now())::int AS overdue ${from}`,
    [projectId])).rows[0];
  return {
    total: Number(totals.total), done: Number(totals.done), overdue: Number(totals.overdue),
    byColumn: await group('c.name'),
    byPriority: await group('t.priority'),
    byAssignee: await group(`COALESCE(u.name, 'Belum ada')`, 'LEFT JOIN users u ON u.id = t.assignee_id'),
  };
}
