import { Router } from 'express';
import * as auth from '../controllers/auth.controller.ts';
import { requireAuth } from '../middleware/auth.ts';
import { rateLimit } from '../middleware/rateLimit.ts';

export const authRoutes = Router();
const limit = rateLimit(20, 15 * 60_000);
authRoutes.post('/register', limit, auth.register);
authRoutes.post('/login', limit, auth.login);
authRoutes.post('/logout', requireAuth, auth.logout);
authRoutes.get('/me', requireAuth, auth.me);
