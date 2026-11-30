import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';
import { listSpeaking, getSpeaking, saveRecording, getRecording, deleteRecording, recordingUpload } from '../services/speaking.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  res.json({ items: await listSpeaking(req.user.id, req.query) });
}));

router.get('/recordings/:recordingId', asyncHandler(async (req, res) => {
  const recording = await getRecording(req.user.id, req.params.recordingId);
  res.setHeader('Content-Type', recording.mimeType);
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(recording.filePath);
}));

router.delete('/recordings/:recordingId', asyncHandler(async (req, res) => {
  res.json(await deleteRecording(req.user.id, req.params.recordingId));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  res.json({ task: await getSpeaking(req.user.id, req.params.id) });
}));

router.post(
  '/:id/recordings',
  recordingUpload.single('audio'),
  asyncHandler(async (req, res) => {
    res.status(201).json(await saveRecording(req.user.id, req.params.id, req.file, req.body.durationSec));
  }),
);

export default router;
