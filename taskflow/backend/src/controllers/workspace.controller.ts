import type { Request, Response } from 'express';
import { z } from 'zod';
import * as workspaces from '../services/workspace.service.ts';

const nameBody = z.object({ name: z.string().trim().min(1).max(80) });
const role = z.enum(['admin', 'member']);
const memberBody = z.object({ email: z.string().trim().toLowerCase().pipe(z.email()), role: role.default('member') });
const param = (req: Request, key: string) => z.uuid().parse(req.params[key]);

export async function list(_req: Request, res: Response) {
  res.json(await workspaces.listFor(res.locals.user.id));
}
export async function create(req: Request, res: Response) {
  res.status(201).json(await workspaces.create(res.locals.user.id, nameBody.parse(req.body).name));
}
export async function rename(req: Request, res: Response) {
  res.json(await workspaces.rename(param(req, 'workspaceId'), nameBody.parse(req.body).name));
}
export async function remove(req: Request, res: Response) {
  await workspaces.remove(param(req, 'workspaceId'));
  res.status(204).end();
}
export async function members(req: Request, res: Response) {
  res.json(await workspaces.members(param(req, 'workspaceId')));
}
export async function addMember(req: Request, res: Response) {
  const body = memberBody.parse(req.body);
  await workspaces.addMember(param(req, 'workspaceId'), res.locals.role, body.email, body.role);
  res.status(201).end();
}
export async function changeRole(req: Request, res: Response) {
  const body = z.object({ role }).parse(req.body);
  await workspaces.changeRole(param(req, 'workspaceId'), param(req, 'userId'), body.role);
  res.status(204).end();
}
export async function removeMember(req: Request, res: Response) {
  const actor = { id: res.locals.user.id, role: res.locals.role };
  await workspaces.removeMember(param(req, 'workspaceId'), actor, param(req, 'userId'));
  res.status(204).end();
}
