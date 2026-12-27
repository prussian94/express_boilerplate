import express from 'express';
import { SignJWT, UnsecuredJWT } from 'jose';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

const now = Math.floor(Date.now() / 1000);
const claims = { sub: 'user-1', exp: now + 60 };

function sign(payload: Record<string, unknown>, secret = 'JWT_SECRET') {
	const key = new TextEncoder().encode(process.env[secret] ?? secret);
	return new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).sign(key);
}

/** Loads a fresh copy of the middleware, because it reads its settings only once. */
async function loadApp(variables: Record<string, string> = {}) {
	vi.resetModules();
	for (const [name, value] of Object.entries(variables)) {
		vi.stubEnv(name, value);
	}
	const { authMiddleware } = await import('./auth.ts');
	const { errorHandler } = await import('./errors.ts');

	const app = express();
	for (const authType of ['NO_AUTH', 'USER_AUTH', 'ADMIN_AUTH'] as const) {
		app.get(`/${authType}`, authMiddleware(authType), (req, res) => {
			res.json({ userId: req.userId, token: req.token });
		});
	}
	app.use(errorHandler);
	return request(app);
}

afterEach(() => {
	vi.unstubAllEnvs();
});

describe('authMiddleware', () => {
	it('lets everyone in with NO_AUTH', async () => {
		const app = await loadApp();

		await app.get('/NO_AUTH').expect(200);
	});

	it.each(['USER_AUTH', 'ADMIN_AUTH'])(
		'rejects requests without a token with %s',
		async (authType) => {
			const app = await loadApp();

			const response = await app.get(`/${authType}`);

			expect(response.status).toBe(401);
			expect(response.headers['www-authenticate']).toBe('Bearer');
			expect(response.body).toEqual({
				meta: { statusCode: 401, message: 'Invalid credentials.', code: 40101 },
			});
		},
	);

	it.each([
		['is malformed', 'abc'],
		['is unsigned', new UnsecuredJWT(claims).encode()],
		['has a wrong signature', sign(claims, 'x'.repeat(32))],
		['has expired', sign({ ...claims, exp: now - 1 })],
		['never expires', sign({ sub: 'user-1' })],
		['has no user', sign({ exp: claims.exp })],
	])('rejects a token that %s', async (_name, token) => {
		const app = await loadApp();

		await app
			.get('/USER_AUTH')
			.auth(await token, { type: 'bearer' })
			.expect(401);
	});

	it('accepts a valid token and sets the user', async () => {
		const app = await loadApp();
		const token = await sign(claims);

		const response = await app
			.get('/USER_AUTH')
			.auth(token, { type: 'bearer' });

		expect(response.status).toBe(200);
		expect(response.body).toEqual({ userId: 'user-1', token });
	});

	it.each([
		[undefined, 403],
		['user', 403],
		['admin', 200],
	])('responds to role %s on ADMIN_AUTH with %i', async (role, status) => {
		const app = await loadApp();

		await app
			.get('/ADMIN_AUTH')
			.auth(await sign({ ...claims, role }), { type: 'bearer' })
			.expect(status);
	});

	it('checks issuer and audience when they are set', async () => {
		const app = await loadApp({ JWT_ISSUER: 'issuer', JWT_AUDIENCE: 'api' });
		const valid = { ...claims, iss: 'issuer', aud: 'api' };

		for (const [payload, status] of [
			[valid, 200],
			[{ ...valid, iss: 'other' }, 401],
			[{ ...valid, aud: 'other' }, 401],
			[claims, 401],
		] as const) {
			await app
				.get('/USER_AUTH')
				.auth(await sign(payload), { type: 'bearer' })
				.expect(status);
		}
	});

	it('refuses to define a protected route without JWT_SECRET', async () => {
		await expect(loadApp({ JWT_SECRET: '' })).rejects.toThrow('JWT_SECRET');
	});
});
