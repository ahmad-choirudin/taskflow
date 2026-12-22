import express, { Router } from 'express';
import * as x from '../controllers/collab.controller.ts';
import * as c from '../controllers/project.controller.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';

export const projectRoutes = Router({ mergeParams: true });
projectRoutes.use(requireAuth, requireRole('member'));
projectRoutes.route('/').get(c.list).post(c.create);
projectRoutes.route('/:projectId').get(c.board).patch(c.update).delete(requireRole('admin'), c.remove);
projectRoutes.get('/:projectId/analytics', c.summary);
projectRoutes.post('/:projectId/columns', c.addColumn);
projectRoutes.route('/:projectId/columns/:columnId').patch(c.renameColumn).delete(requireRole('admin'), c.removeColumn);
projectRoutes.post('/:projectId/tasks', c.createTask);
projectRoutes.route('/:projectId/tasks/:taskId').patch(c.updateTask).delete(c.removeTask);
projectRoutes.post('/:projectId/tasks/:taskId/move', c.moveTask);

const task = '/:projectId/tasks/:taskId';
projectRoutes.get('/:projectId/activity', x.projectActivity);
projectRoutes.get(task, x.detail);
projectRoutes.post(`${task}/comments`, x.addComment);
projectRoutes.delete(`${task}/comments/:itemId`, x.remove('comments'));
projectRoutes.post(`${task}/attachments`, express.raw({ type: 'application/octet-stream', limit: '5mb' }), x.upload);
projectRoutes.route(`${task}/attachments/:itemId`).get(x.download).delete(x.remove('attachments'));
