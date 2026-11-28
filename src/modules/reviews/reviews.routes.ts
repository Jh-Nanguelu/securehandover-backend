import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { ReviewsService } from './reviews.service.js';
import { createReviewSchema, reviewHandoverParamSchema } from './reviews.schema.js';

const router = Router();
const reviewsService = new ReviewsService();

router.post(
  '/:id/review',
  requireAuth,
  validate({ params: reviewHandoverParamSchema, body: createReviewSchema }),
  async (req, res, next) => {
    try {
      const review = await reviewsService.createReview(req.user!.id, req.params.id, req.body);
      res.status(201).json({ success: true, data: review });
    } catch (err) {
      next(err);
    }
  }
);

export const reviewsRouter = router;