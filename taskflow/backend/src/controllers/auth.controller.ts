import type { Request, Response } from 'express';
import { z } from 'zod';
import * as auth from '../services/auth.service.ts';

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const registerBody = z.object({
  name: z.string().trim().min(1).max(80),
  email,
  password: z.string().min(8).max(128),
});
const loginBody = z.object({ email, password: z.string().min(1).max(128) });

export async function register(req: Request, res: Response) {
  const body = registerBody.parse(req.body);
  res.status(201).json(await auth.register(body.name, body.email, body.password));
}
export async function login(req: Request, res: Response) {
  const body = loginBody.parse(req.body);
  res.json(await auth.login(body.email, body.password));
}
export async function logout(_req: Request, res: Response) {
  await auth.logout(res.locals.token);
  res.status(204).end();
}
export function me(_req: Request, res: Response) {
  res.json({ user: res.locals.user });
}
