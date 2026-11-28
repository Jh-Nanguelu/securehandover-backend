import { z } from 'zod';

export const updateProfileSchema = z.object({
  visible_name: z.string().min(2).max(60).optional(),
  full_name: z.string().min(3).max(120).optional(),
  phone: z.string().min(8).max(20).optional(),
  location_zone: z.string().min(3).max(100).optional(),
  avatar_url: z.string().url().optional(),
});

export const updatePreferencesSchema = z.object({
  notifications_enabled: z.boolean(),
  public_location_approx: z.boolean().optional(),
});

export const createPaymentMethodSchema = z.object({
  token: z.string().min(4),
  last_four: z.string().regex(/^\d{4}$/, 'Debe contener exactamente 4 dígitos'),
  brand: z.string().min(2).max(30),
  type: z.enum(['DEBITO', 'CREDITO']).default('DEBITO'),
  holder_name: z.string().min(2).max(100).optional(),
  is_default: z.boolean().default(true),
});

export const paymentMethodIdParamSchema = z.object({
  id: z.string().uuid(),
});