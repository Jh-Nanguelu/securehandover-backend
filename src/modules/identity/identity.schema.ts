import { z } from 'zod';

export const uploadUrlsSchema = z.object({
  id_type: z.enum(['INE', 'PASAPORTE']).default('INE'),
  file_ext: z.enum(['jpg', 'jpeg', 'png', 'webp']).default('jpg'),
});

export const submitIdentitySchema = z.object({
  id_type: z.enum(['INE', 'PASAPORTE']).default('INE'),
  curp: z
    .string()
    .regex(/^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/, 'Formato de CURP inválido')
    .optional(),
  front_path: z.string().min(5),
  back_path: z.string().min(5),
  selfie_path: z.string().min(5),
});