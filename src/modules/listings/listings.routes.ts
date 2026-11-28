import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { ListingsService } from './listings.service.js';
import {
  answerQuestionSchema,
  createListingSchema,
  createListingUploadUrlsSchema,
  createQuestionSchema,
  listingIdParamSchema,
  listListingsQuerySchema,
  myListingsQuerySchema,
  questionIdParamSchema,
  updateListingSchema,
} from './listings.schema.js';

const router = Router();
const listingsService = new ListingsService();

// Rutas públicas de consulta
router.get('/', validate({ query: listListingsQuerySchema }), async (req, res, next) => {
  try {
    const items = await listingsService.listActive(req.query as any);
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

// Rutas privadas del usuario (SIEMPRE antes de /:id)
router.get('/my-listings', requireAuth, validate({ query: myListingsQuerySchema }), async (req, res, next) => {
  try {
    const items = await listingsService.listBySeller(req.user!.id, req.query.status as string | undefined);
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post('/upload-urls', requireAuth, validate({ body: createListingUploadUrlsSchema }), async (req, res, next) => {
  try {
    const result = await listingsService.createPhotoUploadUrls(req.user!.id, req.body.count, req.body.file_ext);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// Detalle público por ID
router.get('/:id', validate({ params: listingIdParamSchema }), async (req, res, next) => {
  try {
    const item = await listingsService.getById(req.params.id);
    res.json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
});

// CRUD autenticado
router.post('/', requireAuth, validate({ body: createListingSchema }), async (req, res, next) => {
  try {
    const created = await listingsService.create(req.user!.id, req.body);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id',
  requireAuth,
  validate({ params: listingIdParamSchema, body: updateListingSchema }),
  async (req, res, next) => {
    try {
      const updated = await listingsService.update(req.user!.id, req.params.id, req.body);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id', requireAuth, validate({ params: listingIdParamSchema }), async (req, res, next) => {
  try {
    await listingsService.delete(req.user!.id, req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// Preguntas y respuestas
router.post(
  '/:id/questions',
  requireAuth,
  validate({ params: listingIdParamSchema, body: createQuestionSchema }),
  async (req, res, next) => {
    try {
      const question = await listingsService.askQuestion(req.user!.id, req.params.id, req.body.question);
      res.status(201).json({ success: true, data: question });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/questions/:questionId/answer',
  requireAuth,
  validate({ params: questionIdParamSchema, body: answerQuestionSchema }),
  async (req, res, next) => {
    try {
      const answered = await listingsService.answerQuestion(
        req.user!.id,
        req.params.questionId,
        req.body.answer
      );
      res.json({ success: true, data: answered });
    } catch (err) {
      next(err);
    }
  }
);

export const listingsRouter = router;