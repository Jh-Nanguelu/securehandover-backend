import { z } from 'zod';

export const createOfferSchema = z.object({
  listing_id: z.string().uuid(),
  offer_amount: z.coerce.number().positive(),
  payment_method: z.enum(['escrow', 'cash']).default('escrow'),
  meeting_point: z
    .object({
      name: z.string().min(3).max(120),
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
    })
    .optional(),
});

export const offerIdParamSchema = z.object({
  id: z.string().uuid(),
});