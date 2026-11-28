import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { ProfileService } from './profile.service.js';
import {
  createPaymentMethodSchema,
  paymentMethodIdParamSchema,
  updatePreferencesSchema,
  updateProfileSchema,
} from './profile.schema.js';

const router = Router();
const profileService = new ProfileService();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const profile = await profileService.getProfile(req.user!.id);
    res.json({ success: true, data: profile });
  } catch (err) {
    next(err);
  }
});

router.patch('/', validate({ body: updateProfileSchema }), async (req, res, next) => {
  try {
    const updated = await profileService.updateProfile(req.user!.id, req.body);
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/preferences', async (req, res, next) => {
  try {
    const prefs = await profileService.getPreferences(req.user!.id);
    res.json({ success: true, data: prefs });
  } catch (err) {
    next(err);
  }
});

router.put('/preferences', validate({ body: updatePreferencesSchema }), async (req, res, next) => {
  try {
    const prefs = await profileService.updatePreferences(req.user!.id, req.body);
    res.json({ success: true, data: prefs });
  } catch (err) {
    next(err);
  }
});

router.get('/payment-methods', async (req, res, next) => {
  try {
    const methods = await profileService.listPaymentMethods(req.user!.id);
    res.json({ success: true, data: methods });
  } catch (err) {
    next(err);
  }
});

router.post('/payment-methods', validate({ body: createPaymentMethodSchema }), async (req, res, next) => {
  try {
    const method = await profileService.addPaymentMethod(req.user!.id, req.body);
    res.status(201).json({ success: true, data: method });
  } catch (err) {
    next(err);
  }
});

router.delete('/payment-methods/:id', validate({ params: paymentMethodIdParamSchema }), async (req, res, next) => {
  try {
    await profileService.deletePaymentMethod(req.user!.id, req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export const profileRouter = router;