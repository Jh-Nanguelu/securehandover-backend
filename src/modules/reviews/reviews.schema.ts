import { z } from 'zod';

export const reviewHandoverParamSchema = z.object({
  id: z.string().uuid(),
});

export const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(600).optional(),
});