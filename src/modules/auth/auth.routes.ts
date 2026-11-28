import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { AuthService } from './auth.service.js';
import { syncProfileSchema } from './auth.schema.js';

const router = Router();
const authService = new AuthService();

router.use(requireAuth);

router.get('/me', async (req, res, next) => {
  try {
    const session = await authService.getSessionSummary(req.user!);
    res.json({ success: true, data: session });
  } catch (err) {
    next(err);
  }
});

router.post('/sync', validate({ body: syncProfileSchema }), async (req, res, next) => {
  try {
    const profile = await authService.syncUserProfile(req.user!, req.body);
    res.status(200).json({ success: true, data: profile });
  } catch (err) {
    next(err);
  }
});

export const authRouter = router;