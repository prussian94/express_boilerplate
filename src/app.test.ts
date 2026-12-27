import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

const HEALTH_URL = '/boilerplate/api/v1/application/healthcheck';

/** Loads a fresh copy of the app, because it reads its settings only once. */
async function loadApp(variables: Record<string, string> = {}) {
	vi.resetModules();
	for (const [name, value] of Object.entries(variables)) {
		vi.stubEnv(name, value);
	}
	const { app } = await import('./app.ts');
	return request(app);
}

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

describe('app', () => {
	it('responds on the root URL', async () => {
		const app = await loadApp();

		const response = await app.get('/');

		expect(response.status).toBe(200);
		expect(response.text).toBe('Audere est facere');
	});

	it('responds to unknown URLs with JSON', async () => {
		const app = await loadApp();

		const response = await app.get('/missing');

		expect(response.status).toBe(404);
		expect(response.body).toEqual({
			meta: { statusCode: 404, message: 'Not found.', code: 40401 },
		});
	});

	it('sends security headers and a request ID', async () => {
		const app = await loadApp();

		const { headers } = await app.get('/');

		expect(headers).toHaveProperty('content-security-policy');
		expect(headers).toHaveProperty('x-request-id');
		expect(headers).not.toHaveProperty('x-powered-by');
	});

	it('uses API_VERSION in the URL', async () => {
		const app = await loadApp({ API_VERSION: 'v2' });

		await app.get(HEALTH_URL).expect(404);
		await app.get(HEALTH_URL.replace('v1', 'v2')).expect(200);
	});
});

describe('CORS', () => {
	it.each([
		['blocks other origins by default', '', undefined],
		[
			'allows listed origins',
			'https://a.example, https://b.example',
			'https://b.example',
		],
		['allows all origins with *', '*', '*'],
	])('%s', async (_name, origins, expected) => {
		const app = await loadApp({ CORS_ORIGINS: origins });

		const { headers } = await app.get('/').set('Origin', 'https://b.example');

		expect(headers['access-control-allow-origin']).toBe(expected);
	});
});

describe('rate limit', () => {
	it('limits the API, but not the health check', async () => {
		const app = await loadApp({ RATE_LIMIT_PER_MINUTE: '1' });

		await app.get('/boilerplate/api/v1/anything').expect(404);
		const response = await app.get('/boilerplate/api/v1/anything');

		expect(response.status).toBe(429);
		expect(response.headers).toHaveProperty('retry-after');
		expect(response.body).toEqual({
			meta: { statusCode: 429, message: 'Too many requests.', code: 42901 },
		});
		await app.get(HEALTH_URL).expect(200);
	});

	it.each([
		['trusts the client IP from a known proxy', '1', 404],
		['cannot be avoided with a fake client IP', '0', 429],
	])('%s', async (_name, proxies, status) => {
		const app = await loadApp({
			RATE_LIMIT_PER_MINUTE: '1',
			TRUST_PROXY: proxies,
		});
		// The rate limiter warns about the header when there should be no proxy.
		vi.spyOn(console, 'error').mockReturnValue();
		const requestFrom = (ip: string) =>
			app.get('/boilerplate/api/v1/anything').set('X-Forwarded-For', ip);

		await requestFrom('203.0.113.1').expect(404);
		await requestFrom('203.0.113.2').expect(status);
	});
});

describe('docs', () => {
	it('describes the routes', async () => {
		const app = await loadApp();

		const response = await app.get('/docs/openapi.json');

		expect(response.body).toMatchObject({
			servers: [{ url: '/boilerplate/api/v1' }],
			paths: { '/application/healthcheck': { get: {} } },
		});
		await app.get('/docs').expect(301).expect('Location', '/docs/');
		await app.get('/docs/').expect(200).expect('Content-Type', /html/);
	});

	it('is off in production unless enabled', async () => {
		const production = await loadApp({ NODE_ENV: 'production' });
		await production.get('/docs/').expect(404);

		const enabled = await loadApp({ DOCS_ENABLED: 'true' });
		await enabled.get('/docs/').expect(200);
	});
});
