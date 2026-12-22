import type { RequestHandler } from 'express';
import { z } from 'zod';
import { HttpError } from '../errors.ts';
import { userFromToken } from '../services/auth.service.ts';
import { roleOf, type Role } from '../services/workspace.service.ts';

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  const user = token ? await userFromToken(token) : undefined;
  if (!user) throw new HttpError(401, 'Silakan login');
  res.locals.user = user;
  res.locals.token = token;
  next();
};

const rank: Record<Role, number> = { member: 1, admin: 2, owner: 3 };

/** Bukan member = 404, supaya keberadaan workspace tidak bocor. */
export const requireRole = (minimum: Role): RequestHandler => async (req, res, next) => {
  const id = z.uuid().safeParse(req.params.workspaceId);
  const role = id.success ? await roleOf(id.data, res.locals.user.id) : undefined;
  if (!role) throw new HttpError(404, 'Workspace tidak ditemukan');
  if (rank[role] < rank[minimum]) throw new HttpError(403, 'Tidak punya akses');
  res.locals.role = role;
  next();
};
