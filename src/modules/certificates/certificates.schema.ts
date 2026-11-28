import { z } from 'zod';

export const handoverIdCertificateParamSchema = z.object({
  handoverId: z.string().uuid(),
});