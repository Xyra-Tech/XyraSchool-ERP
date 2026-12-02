import express, { Express } from 'express';
import cors from 'cors';
import { errorHandler, notFoundHandler } from './errors';
import { auditRouter } from './routes/audit';
import { authRouter } from './routes/auth';
import { dashboardRouter } from './routes/dashboard';
import { invitationsRouter } from './routes/invitations';
import { plansRouter } from './routes/plans';
import { groupsRouter, schoolsRouter } from './routes/schools';

export function createPlatformApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const allowedOrigins = (process.env.PLATFORM_CORS_ORIGINS || 'http://localhost:3100')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by XyraTech platform CORS policy'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  const healthPayload = { success: true, status: 'ok', service: 'xyratech-platform-api' };

  // Friendly responses for humans opening the API in a browser.
  app.get(['/', '/health', '/api/v1/platform/health'], (_req, res) => {
    res.json({ ...healthPayload, api: '/api/v1/platform' });
  });

  app.use('/api/v1/platform/auth', authRouter);
  app.use('/api/v1/platform/dashboard', dashboardRouter);
  app.use('/api/v1/platform/schools', schoolsRouter);
  app.use('/api/v1/platform/groups', groupsRouter);
  app.use('/api/v1/platform/invitations', invitationsRouter);
  app.use('/api/v1/platform/audit-logs', auditRouter);
  app.use('/api/v1/platform/plans', plansRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
