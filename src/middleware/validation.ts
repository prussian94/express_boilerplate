import type { Request, RequestHandler } from 'express';
import type { z } from 'zod';
import { Exceptions, type ErrorDetail } from '../lib/errors.ts';

export interface RequestSchemas {
	params?: z.ZodObject;
	query?: z.ZodObject;
	body?: z.ZodType;
}

type Parsed<T> = T extends z.ZodType ? z.output<T> : unknown;

/** A request whose params, query and body have the types of their schemas. */
export type CustomRequest<S extends RequestSchemas = RequestSchemas> = Request<
	Parsed<S['params']>,
	unknown,
	Parsed<S['body']>,
	Parsed<S['query']>
>;

/** Replaces params, query and body with their parsed values, or responds with 400. */
export function validate(schemas: RequestSchemas): RequestHandler {
	return async (req, _res, next) => {
		const errors: ErrorDetail[] = [];

		for (const part of ['params', 'query', 'body'] as const) {
			const result = await schemas[part]?.safeParseAsync(req[part]);

			if (result?.success) {
				// Not a plain assignment, because req.query is read-only in Express 5.
				Object.defineProperty(req, part, {
					value: result.data,
					configurable: true,
					enumerable: true,
					writable: true,
				});
			}

			for (const issue of result?.error?.issues ?? []) {
				errors.push({
					path: [part, ...issue.path].join('.'),
					message: issue.message,
				});
			}
		}

		if (errors.length > 0) {
			throw Exceptions.badRequest(undefined, { errors });
		}

		next();
	};
}
