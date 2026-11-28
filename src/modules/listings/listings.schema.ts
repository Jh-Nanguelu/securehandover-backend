import { z } from 'zod';

export const listListingsQuerySchema = z.object({
  category: z.string().min(1).optional(),
  search: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const myListingsQuerySchema = z.object({
  status: z.enum(['draft', 'active', 'in_handover', 'sold', 'archived']).optional(),
});

export const listingIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const questionIdParamSchema = z.object({
  questionId: z.string().uuid(),
});

export const createListingSchema = z.object({
  title: z.string().min(3).max(120),
  category: z.string().min(2).max(50),
  condition: z.string().min(2).max(40),
  description: z.string().min(10).max(2000),
  price_mxn: z.coerce.number().positive(),
  location_zone: z.string().min(3).max(100).default('Roma Norte, CDMX'),
  status: z.enum(['draft', 'active']).default('draft'),
  image_urls: z.array(z.string().url()).max(8).optional(),
});

export const updateListingSchema = z.object({
  title: z.string().min(3).max(120).optional(),
  category: z.string().min(2).max(50).optional(),
  condition: z.string().min(2).max(40).optional(),
  description: z.string().min(10).max(2000).optional(),
  price_mxn: z.coerce.number().positive().optional(),
  location_zone: z.string().min(3).max(100).optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
  image_urls: z.array(z.string().url()).max(8).optional(),
});

export const createListingUploadUrlsSchema = z.object({
  count: z.coerce.number().int().min(1).max(8).default(1),
  file_ext: z.enum(['jpg', 'jpeg', 'png', 'webp']).default('jpg'),
});

export const createQuestionSchema = z.object({
  question: z.string().min(5).max(500),
});

export const answerQuestionSchema = z.object({
  answer: z.string().min(2).max(1000),
});