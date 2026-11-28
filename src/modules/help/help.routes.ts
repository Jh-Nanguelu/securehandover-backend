import { Router } from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import { HelpService } from './help.service.js';
import { faqsQuerySchema } from './help.schema.js';

const router = Router();
const helpService = new HelpService();

router.get('/faqs', validate({ query: faqsQuerySchema }), (req, res) => {
  const faqs = helpService.getFaqs(req.query.category as string | undefined);
  res.json({ success: true, data: faqs });
});

export const helpRouter = router;