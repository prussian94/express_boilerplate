import { randomUUID } from 'node:crypto';
import { pino, type SerializedRequest, type SerializedResponse } from 'pino';
import { pinoHttp } from 'pino-http';
import { env } from '../config/env.ts';

export const logger = pino({ level: env.LOG_LEVEL });

export const requestLogger = pinoHttp({
	logger,
	genReqId: (_req, res) => {
		const id = randomUUID();
		res.setHeader('X-Request-Id', id);
		return id;
	},
	customLogLevel: (_req, res, error) =>
		error || res.statusCode >= 500 ? 'error' : 'info',
	// Headers are left out, because they can contain tokens and cookies.
	serializers: {
		req: ({ id, method, url }: SerializedRequest) => ({ id, method, url }),
		res: ({ statusCode }: SerializedResponse) => ({ statusCode }),
	},
});
