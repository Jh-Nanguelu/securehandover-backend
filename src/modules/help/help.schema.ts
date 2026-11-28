import { z } from 'zod';

export const faqsQuerySchema = z.object({
  category: z.enum(['general', 'escrow', 'kyc', 'handover', 'disputes']).optional(),
});