import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { IdentityService } from './identity.service.js';
import { submitIdentitySchema, uploadUrlsSchema } from './identity.schema.js';

const router = Router();
const identityService = new IdentityService();

router.use(requireAuth);

router.get('/status', async (req, res, next) => {
  try {
    const status = await identityService.getStatus(req.user!.id);
    res.json({ success: true, data: status });
  } catch (err) {
    next(err);
  }
});

router.post('/upload-urls', validate({ body: uploadUrlsSchema }), async (req, res, next) => {
  try {
    const urls = await identityService.createUploadUrls(req.user!.id, req.body.file_ext);
    res.json({ success: true, data: urls });
  } catch (err) {
    next(err);
  }
});

router.post('/submit', validate({ body: submitIdentitySchema }), async (req, res, next) => {
  try {
    const verification = await identityService.submitVerification(req.user!.id, req.body);
    res.status(201).json({ success: true, data: verification });
  } catch (err) {
    next(err);
  }
});

export const identityRouter = router;