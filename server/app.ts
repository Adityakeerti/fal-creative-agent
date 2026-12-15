import express from 'express';
import { checkReviewAccess, reviewHeaders } from './review-access.ts';
import { api, apiError } from './routes.ts';

export function createApp({ reviewOnly = false } = {}) {
  const app = express();
  app.disable('x-powered-by');

  if (reviewOnly) {
    app.use('/api', (req, res, next) => {
      const failure = checkReviewAccess(req.get('authorization'));
      if (failure) {
        res.set(failure.headers).status(failure.status).json({ error: failure.message });
        return;
      }
      res.set(reviewHeaders);
      next();
    });
  }

  app.use(express.json({ limit: '16kb' }));
  app.use('/api', api);
  app.use(apiError);
  return app;
}
