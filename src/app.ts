import cors from 'cors';
import express, { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.ts';
import { healthRouter } from './features/health/health.routes.ts';
import { Exceptions } from './lib/errors.ts';
import { requestLogger } from './lib/logger.ts';
import { docsRouter } from './lib/openapi.ts';
import { errorHandler, notFoundHandler } from './middleware/errors.ts';

const API_PREFIX = `/boilerplate/api/${env.API_VERSION}`;

export const app = express();

// With false instead of 0, the rate limiter warns when there is a proxy after all.
app.set('trust proxy', env.TRUST_PROXY || false);

app.use(requestLogger, helmet(), cors({ origin: env.CORS_ORIGINS }));

app.get('/', (_req, res) => {
	res.send('Audere est facere');
});

const api = Router();

// Comes before the rate limiter, so that frequent checks by a load balancer never fail.
api.use(healthRouter);

api.use(
	rateLimit({
		windowMs: 60_000,
		limit: env.RATE_LIMIT_PER_MINUTE,
		standardHeaders: 'draft-8',
		legacyHeaders: false,
		handler: (_req, _res, next) => {
			next(Exceptions.tooManyRequests());
		},
	}),
);
api.use(express.json());

// Add the routers of your own features here.

app.use(API_PREFIX, api);

if (env.DOCS_ENABLED) {
	app.use('/docs', docsRouter(API_PREFIX));
}

app.use(notFoundHandler);
app.use(errorHandler);
