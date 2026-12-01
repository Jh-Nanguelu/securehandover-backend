import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { OffersService } from './offers.service.js';
import { createOfferSchema, offerIdParamSchema } from './offers.schema.js';

const router = Router();
const offersService = new OffersService();

router.use(requireAuth);

router.post('/', validate({ body: createOfferSchema }), async (req, res, next) => {
  try {
    const offer = await offersService.createOffer(req.user!.id, req.body);
    res.status(201).json({ success: true, data: offer });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const offers = await offersService.listUserOffers(req.user!.id);
    res.json({ success: true, data: offers });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', validate({ params: offerIdParamSchema }), async (req, res, next) => {
  try {
    const offer = await offersService.getOfferById(req.user!.id, req.params.id);
    res.json({ success: true, data: offer });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/accept', validate({ params: offerIdParamSchema }), async (req, res, next) => {
  try {
    const result = await offersService.acceptOffer(req.user!.id, req.params.id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/reject', validate({ params: offerIdParamSchema }), async (req, res, next) => {
  try {
    const result = await offersService.rejectOffer(req.user!.id, req.params.id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export const offersRouter = router;