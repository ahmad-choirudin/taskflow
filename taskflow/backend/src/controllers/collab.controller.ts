import type { Request, Response } from 'express';
import { z } from 'zod';
import * as activity from '../services/activity.service.ts';
import * as collab from '../services/collab.service.ts';
import { query } from '../db.ts';
import { find } from '../services/project.service.ts';

const uuid = z.uuid();
const param = (req: Request, key: string) => uuid.parse(req.params[key]);
const ref = (req: Request) => ({
  workspaceId: param(req, 'workspaceId'), projectId: param(req, 'projectId'), taskId: param(req, 'taskId'),
});
const actor = (res: Response) => ({ id: res.locals.user.id, role: res.locals.role });

export async function projectActivity(req: Request, res: Response) {
  const projectId = param(req, 'projectId');
  await find(query, param(req, 'workspaceId'), projectId);
  res.json(await activity.list(projectId));
}
export async function detail(req: Request, res: Response) {
  res.json(await collab.detail(ref(req)));
}
export async function addComment(req: Request, res: Response) {
  const { body } = z.object({ body: z.string().trim().min(1).max(2000) }).parse(req.body);
  await collab.addComment(ref(req), actor(res), body);
  res.status(201).end();
}
export async function upload(req: Request, res: Response) {
  const name = z.string().trim().min(1).max(200).parse(req.query.name).replace(/[\x00-\x1f\x7f/\\]/g, '_');
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw new z.ZodError([{ code: 'custom', path: ['file'], message: 'File kosong', input: null }]);
  await collab.addAttachment(ref(req), actor(res), name, req.body);
  res.status(201).end();
}
export async function download(req: Request, res: Response) {
  const file = await collab.download(ref(req), param(req, 'itemId'));
  // Selalu diunduh, tidak pernah dirender browser.
  res.set({
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
  }).send(file.data);
}
export const remove = (table: 'comments' | 'attachments') => async (req: Request, res: Response) => {
  await collab.remove(table, ref(req), actor(res), param(req, 'itemId'));
  res.status(204).end();
};
export async function reminders(req: Request, res: Response) {
  res.json(await collab.reminders(param(req, 'workspaceId'), res.locals.user.id));
}
export async function dismiss(req: Request, res: Response) {
  await collab.dismiss(param(req, 'workspaceId'), res.locals.user.id, param(req, 'taskId'));
  res.status(204).end();
}
