import { Router } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { z } from 'zod';
import { createDocument, type ZodOpenApiPathsObject } from 'zod-openapi';
import { env } from '../config/env.ts';
import { AuthType } from '../middleware/auth.ts';
import type { RequestSchemas } from '../middleware/validation.ts';
import type { RouteDefinition } from './routes.ts';

const paths: ZodOpenApiPathsObject = {};

const meta = z.object({
	statusCode: z.int(),
	message: z.string().optional(),
	code: z.int().optional(),
});

const errorResponse = z
	.object({
		meta,
		errors: z
			.array(z.object({ path: z.string(), message: z.string() }))
			.optional(),
	})
	.meta({ id: 'ErrorResponse' });

const json = (schema: z.ZodType) => ({ 'application/json': { schema } });

const failure = (description: string) => ({
	description,
	content: json(errorResponse),
});

export function documentRoute(
	route: Omit<RouteDefinition<RequestSchemas, z.ZodType>, 'handler'>,
) {
	const { request, response, statusCode = 200 } = route;
	const needsToken = route.auth !== AuthType.NO_AUTH;
	const path = route.path.replace(/:(\w+)/g, '{$1}');

	const success = z.object({
		...(response && { data: response }),
		pagination: z.string().optional(),
		meta,
	});

	paths[path] = {
		...paths[path],
		[route.method]: {
			summary: route.summary,
			tags: [path.split('/')[1]],
			...(needsToken && { security: [{ bearerAuth: [] }] }),
			requestParams: {
				...(request?.params && { path: request.params }),
				...(request?.query && { query: request.query }),
			},
			...(request?.body && {
				requestBody: { required: true, content: json(request.body) },
			}),
			responses: {
				[statusCode]: {
					description: 'Success',
					...(statusCode !== 204 && { content: json(success) }),
				},
				...(request && { 400: failure('The request is not valid') }),
				...(needsToken && {
					401: failure('The token is missing or not valid'),
					403: failure('The token does not give access to this route'),
				}),
				default: failure('Any other error'),
			},
		},
	};
}

export function createOpenApiDocument(apiPrefix: string) {
	return createDocument(
		{
			openapi: '3.1.1',
			info: { title: 'Express Boilerplate API', version: env.API_VERSION },
			servers: [{ url: apiPrefix }],
			components: {
				securitySchemes: {
					bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
				},
			},
			paths,
		},
		{
			override: ({ jsonSchema, zodSchema, io }) => {
				// JSON has no dates, so responses contain them as strings.
				if (zodSchema._zod.def.type === 'date' && io === 'output') {
					jsonSchema.type = 'string';
					jsonSchema.format = 'date-time';
				}
				// The format is enough. From a pattern, the docs page creates unreadable examples.
				if (jsonSchema.format) {
					delete jsonSchema.pattern;
				}
			},
		},
	);
}

/** Serves the docs page, and the document itself at /openapi.json. */
export function docsRouter(apiPrefix: string) {
	const document = createOpenApiDocument(apiPrefix);
	const router = Router();

	// By default, Helmet makes browsers load scripts over HTTPS, which breaks the page on plain HTTP.
	router.use(
		helmet.contentSecurityPolicy({
			directives: { upgradeInsecureRequests: null },
		}),
	);
	router.get('/openapi.json', (_req, res) => {
		res.json(document);
	});
	router.use(swaggerUi.serve, swaggerUi.setup(document));

	return router;
}
