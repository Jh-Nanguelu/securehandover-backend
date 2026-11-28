import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { CertificatesService } from './certificates.service.js';
import { handoverIdCertificateParamSchema } from './certificates.schema.js';

const router = Router();
const certificatesService = new CertificatesService();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const certificates = await certificatesService.listUserCertificates(req.user!.id);
    res.json({ success: true, data: certificates });
  } catch (err) {
    next(err);
  }
});

router.get('/:handoverId', validate({ params: handoverIdCertificateParamSchema }), async (req, res, next) => {
  try {
    const certificate = await certificatesService.getCertificateByHandoverId(
      req.user!.id,
      req.params.handoverId
    );
    res.json({ success: true, data: certificate });
  } catch (err) {
    next(err);
  }
});

export const certificatesRouter = router;