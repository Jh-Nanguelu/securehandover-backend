import { z } from 'zod';

export const syncProfileSchema = z.object({
  full_name: z.string().min(2).max(120).optional(),
  visible_name: z.string().min(2).max(60).optional(),
  phone: z.string().min(8).max(20).optional(),
  location_zone: z.string().min(3).max(100).optional(),
  avatar_url: z.string().url().optional(),
});