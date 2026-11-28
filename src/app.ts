import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { errorHandler } from './middleware/error.middleware.js';
import { profileRouter } from './modules/profile/profile.routes.js';
import { identityRouter } from './modules/identity/identity.routes.js';
import { listingsRouter } from './modules/listings/listings.routes.js';
import { offersRouter } from './modules/offers/offers.routes.js';
import { handoversRouter } from './modules/handovers/handovers.routes.js';
import { certificatesRouter } from './modules/certificates/certificates.routes.js';
import { reviewsRouter } from './modules/reviews/reviews.routes.js';
import { helpRouter } from './modules/help/help.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';

const app = express();

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '2mb' }));

app.get('/health', (_req, res) => {
  res.json({
    success: true,
    service: 'securehandover-backend',
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/profile', profileRouter);
app.use('/api/v1/identity', identityRouter);
app.use('/api/v1/listings', listingsRouter);
app.use('/api/v1/offers', offersRouter);
app.use('/api/v1/handovers', handoversRouter);
app.use('/api/v1/handovers', reviewsRouter);
app.use('/api/v1/certificates', certificatesRouter);
app.use('/api/v1/help', helpRouter);

app.use(errorHandler);

export { app };