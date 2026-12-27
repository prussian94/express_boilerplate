import express, { Router } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AuthType } from '../middleware/auth.ts';
import { errorHandler } from '../middleware/errors.ts';
import { createOpenApiDocument } from './openapi.ts';
import { addRoute } from './routes.ts';

const router = Router();

addRoute(router, {
	method: 'post',
	path: '/teams/:teamId/members',
	auth: AuthType.NO_AUTH,
	summary: 'Add a member',
	request: {
		params: z.object({ teamId: z.coerce.number() }),
		query: z.object({ notify: z.stringbool().default(false) }),
		body: z.object({ email: z.email() }),
	},
	response: z.object({
		teamId: z.number(),
		notify: z.boolean(),
		email: z.string(),
		createdAt: z.date(),
	}),
	statusCode: 201,
	handler: ({ params, query, body }) => ({
		status: { message: 'Member added.' },
		data: { ...params, ...query, ...body, createdAt: new Date(0) },
	}),
});

addRoute(router, {
	method: 'delete',
	path: '/teams/:teamId',
	auth: AuthType.ADMIN_AUTH,
	summary: 'Delete a team',
	statusCode: 204,
	handler: () => undefined,
});

addRoute(router, {
	method: 'get',
	path: '/nothing',
	auth: AuthType.NO_AUTH,
	summary: 'Return nothing',
	handler: () => undefined,
});

const app = request(
	express().use(express.json()).use(router).use(errorHandler),
);

describe('addRoute', () => {
	it('passes parsed values to the handler', async () => {
		const response = await app
			.post('/teams/7/members?notify=true')
			.send({ email: 'a@example.com', unknown: 'is removed' });

		expect(response.status).toBe(201);
		expect(response.body).toEqual({
			data: {
				teamId: 7,
				notify: true,
				email: 'a@example.com',
				createdAt: '1970-01-01T00:00:00.000Z',
			},
			meta: { statusCode: 201, message: 'Member added.' },
		});
	});

	it('reports every problem in the request', async () => {
		const response = await app
			.post('/teams/x/members?notify=maybe')
			.send({ email: 'a' });

		expect(response.status).toBe(400);
		expect(response.body).toMatchObject({
			meta: { statusCode: 400, message: 'Bad request.', code: 40001 },
			errors: [
				{ path: 'params.teamId' },
				{ path: 'query.notify' },
				{ path: 'body.email' },
			],
		});
	});

	it('responds with 400 when the body is missing', async () => {
		const response = await app.post('/teams/7/members');

		expect(response.status).toBe(400);
		expect(response.body).toMatchObject({ errors: [{ path: 'body' }] });
	});

	it('accepts handlers that return nothing', async () => {
		const response = await app.get('/nothing');

		expect(response.status).toBe(200);
		expect(response.body).toEqual({ meta: { statusCode: 200 } });
	});
});

describe('createOpenApiDocument', () => {
	const document = createOpenApiDocument('/api');

	it('describes requests and responses', () => {
		const operation = document.paths?.['/teams/{teamId}/members']?.post;

		expect(operation).toMatchObject({
			tags: ['teams'],
			parameters: [
				{ in: 'path', name: 'teamId', required: true },
				{ in: 'query', name: 'notify' },
			],
			requestBody: {
				required: true,
				content: {
					'application/json': {
						schema: { properties: { email: { format: 'email' } } },
					},
				},
			},
			responses: {
				201: {
					content: {
						'application/json': {
							schema: {
								properties: {
									data: {
										properties: {
											createdAt: { type: 'string', format: 'date-time' },
										},
									},
								},
							},
						},
					},
				},
				400: {},
			},
		});
		expect(operation).not.toHaveProperty('security');
		expect(JSON.stringify(operation)).not.toContain('pattern');
	});

	it('marks routes that need a token', () => {
		expect(document.paths?.['/teams/{teamId}']?.delete).toMatchObject({
			security: [{ bearerAuth: [] }],
			responses: { 204: { description: 'Success' }, 401: {}, 403: {} },
		});
	});
});
