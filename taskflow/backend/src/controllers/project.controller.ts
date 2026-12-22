import type { Request, Response } from 'express';
import { z } from 'zod';
import * as analytics from '../services/analytics.service.ts';
import * as projects from '../services/project.service.ts';
import * as tasks from '../services/task.service.ts';

const uuid = z.uuid();
const name = z.string().trim().min(1).max(80);
const description = z.string().max(5000);
const taskFields = z.object({
  title: z.string().trim().min(1).max(200),
  description,
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  assigneeId: uuid.nullable(),
  dueAt: z.iso.datetime({ offset: true }).nullable(),
  remindAt: z.iso.datetime({ offset: true }).nullable(),
}).partial();
const newTask = taskFields.required({ title: true }).extend({ columnId: uuid });
const moveBody = z.object({ columnId: uuid, position: z.number().int().min(0) });

const ids = (req: Request) => [uuid.parse(req.params.workspaceId), uuid.parse(req.params.projectId)] as const;
const param = (req: Request, key: string) => uuid.parse(req.params[key]);

export async function list(req: Request, res: Response) {
  res.json(await projects.list(param(req, 'workspaceId')));
}
export async function create(req: Request, res: Response) {
  const body = z.object({ name, description: description.default('') }).parse(req.body);
  res.status(201).json(await projects.create(param(req, 'workspaceId'), body.name, body.description));
}
export async function board(req: Request, res: Response) {
  res.json(await projects.board(...ids(req)));
}
export async function update(req: Request, res: Response) {
  const body = z.object({ name, description }).partial().parse(req.body);
  res.json(await projects.update(...ids(req), body.name, body.description));
}
export async function remove(req: Request, res: Response) {
  await projects.remove(...ids(req));
  res.status(204).end();
}
export async function addColumn(req: Request, res: Response) {
  res.status(201).json(await projects.addColumn(...ids(req), z.object({ name }).parse(req.body).name));
}
export async function renameColumn(req: Request, res: Response) {
  const body = z.object({ name, isDone: z.boolean() }).partial().parse(req.body);
  res.json(await projects.renameColumn(...ids(req), param(req, 'columnId'), body.name, body.isDone));
}
export async function removeColumn(req: Request, res: Response) {
  await projects.removeColumn(...ids(req), param(req, 'columnId'));
  res.status(204).end();
}
export async function createTask(req: Request, res: Response) {
  const { columnId, ...fields } = newTask.parse(req.body);
  res.status(201).json(await tasks.create(...ids(req), res.locals.user.id, columnId, fields));
}
export async function updateTask(req: Request, res: Response) {
  res.json(await tasks.update(...ids(req), res.locals.user.id, param(req, 'taskId'), taskFields.parse(req.body)));
}
export async function moveTask(req: Request, res: Response) {
  const body = moveBody.parse(req.body);
  await tasks.move(...ids(req), res.locals.user.id, param(req, 'taskId'), body.columnId, body.position);
  res.status(204).end();
}
export async function removeTask(req: Request, res: Response) {
  await tasks.remove(...ids(req), res.locals.user.id, param(req, 'taskId'));
  res.status(204).end();
}
export async function summary(req: Request, res: Response) {
  res.json(await analytics.summary(...ids(req)));
}
