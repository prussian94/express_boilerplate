import { Router } from 'express';
import { addRoute } from '../../lib/routes.ts';
import { AuthType } from '../../middleware/auth.ts';
import { healthCheck } from './health.controller.ts';

export const healthRouter = Router();

addRoute(healthRouter, {
	method: 'get',
	path: '/application/healthcheck',
	auth: AuthType.NO_AUTH,
	summary: 'Check that the service is running',
	handler: healthCheck,
});
