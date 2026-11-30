import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { prisma } from '../config/prisma.js';
import {
  resourceList,
  listResource,
  createResource,
  updateResource,
  deleteResource,
  exportResource,
  importResource,
  exportAll,
  adminStats,
  listUsers,
} from '../services/admin.js';

const router = Router();
router.use(requireAdmin);

router.get('/stats', asyncHandler(async (req, res) => {
  res.json(await adminStats());
}));

router.get('/resources', (_req, res) => {
  res.json({ resources: resourceList() });
});

router.get('/export-all', asyncHandler(async (req, res) => {
  res.setHeader('Content-Disposition', 'attachment; filename="english-platform-content.json"');
  res.json(await exportAll());
}));

router.get('/users', asyncHandler(async (req, res) => {
  res.json(await listUsers(req.query));
}));

router.patch(
  '/users/:id',
  validate(z.object({ role: z.enum(['USER', 'ADMIN']).optional(), name: z.string().trim().min(2).max(80).optional() })),
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user.id && req.body.role && req.body.role !== 'ADMIN') {
      throw new HttpError(422, 'Нельзя снять роль администратора с самого себя');
    }
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: req.body,
      select: { id: true, name: true, email: true, role: true, xp: true, streak: true },
    });
    res.json({ user });
  }),
);

router.get('/export/:resource', asyncHandler(async (req, res) => {
  res.setHeader('Content-Disposition', `attachment; filename="${req.params.resource}.json"`);
  res.json({ items: await exportResource(req.params.resource) });
}));

router.post(
  '/import/:resource',
  validate(z.object({ items: z.array(z.record(z.any())).max(1000) })),
  asyncHandler(async (req, res) => {
    res.json(await importResource(req.params.resource, req.body.items));
  }),
);

router.get('/content/:resource', asyncHandler(async (req, res) => {
  res.json(await listResource(req.params.resource, req.query));
}));

router.post('/content/:resource', asyncHandler(async (req, res) => {
  res.status(201).json({ item: await createResource(req.params.resource, req.body) });
}));

router.patch('/content/:resource/:id', asyncHandler(async (req, res) => {
  res.json({ item: await updateResource(req.params.resource, req.params.id, req.body) });
}));

router.delete('/content/:resource/:id', asyncHandler(async (req, res) => {
  res.json(await deleteResource(req.params.resource, req.params.id));
}));

export default router;
