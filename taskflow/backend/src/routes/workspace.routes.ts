import { Router } from 'express';
import * as collab from '../controllers/collab.controller.ts';
import * as ws from '../controllers/workspace.controller.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';

export const workspaceRoutes = Router();
workspaceRoutes.use(requireAuth);
workspaceRoutes.route('/').get(ws.list).post(ws.create);
workspaceRoutes.route('/:workspaceId')
  .patch(requireRole('admin'), ws.rename)
  .delete(requireRole('owner'), ws.remove);
workspaceRoutes.route('/:workspaceId/members')
  .get(requireRole('member'), ws.members)
  .post(requireRole('admin'), ws.addMember);
workspaceRoutes.route('/:workspaceId/members/:userId')
  .patch(requireRole('owner'), ws.changeRole)
  .delete(requireRole('member'), ws.removeMember); // aturan detail di service
workspaceRoutes.get('/:workspaceId/reminders', requireRole('member'), collab.reminders);
workspaceRoutes.post('/:workspaceId/reminders/:taskId/dismiss', requireRole('member'), collab.dismiss);
