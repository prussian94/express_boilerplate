import express, { type Response } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { Exceptions } from '../lib/errors.ts';
import { errorHandler } from './errors.ts';

/** Sends a request to a route that throws the given error. */
async function respondTo(error: unknown) {
	let loggedError: Response['err'];

	const app = express();
	app.get('/', (_req, res) => {
		res.on('finish', () => {
			loggedError = res.err;
		});
		throw error;
	});
	app.use(errorHandler);

	const response = await request(app).get('/');
	return {
		status: response.status,
		body: response.body as unknown,
		loggedError,
	};
}

const internalServerError = {
	meta: { statusCode: 500, message: 'Internal server error.', code: 50001 },
};

describe('errorHandler', () => {
	it('sends the details of an exception', async () => {
		const { status, body, loggedError } = await respondTo(
			Exceptions.notFound('User not found.'),
		);

		expect(status).toBe(404);
		expect(body).toEqual({
			meta: { statusCode: 404, message: 'User not found.', code: 40401 },
		});
		expect(loggedError).toBeUndefined();
	});

	it('logs an unexpected error, but hides it from the client', async () => {
		const error = new Error('Password of db-1 is wrong');

		const { status, body, loggedError } = await respondTo(error);

		expect(status).toBe(500);
		expect(body).toEqual(internalServerError);
		expect(loggedError).toBe(error);
	});

	it('hides errors of other services, even with a 4xx status', async () => {
		const error = Object.assign(new Error('GET http://internal/users: 404'), {
			status: 404,
		});

		expect((await respondTo(error)).body).toEqual(internalServerError);
	});

	it.each([
		['malformed JSON', '/', '{"name":', 400],
		['a body that is too large', '/', JSON.stringify('x'.repeat(102_400)), 413],
		['a malformed URL', '/%E0%A4%A', '{}', 400],
	])('blames the client for %s', async (_name, url, body, status) => {
		const app = express();
		app.use(express.json());
		app.post('/:id', () => undefined);
		app.use(errorHandler);

		const response = await request(app).post(url).type('json').send(body);

		expect(response.status).toBe(status);
		expect(response.body).toMatchObject({
			meta: { statusCode: status, code: status * 100 + 1 },
		});
	});
});
