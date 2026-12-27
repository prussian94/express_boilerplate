import request from 'supertest';
import { expect, it } from 'vitest';
import { app } from '../../app.ts';

it('reports that the service is running', async () => {
	const response = await request(app).get(
		'/boilerplate/api/v1/application/healthcheck',
	);

	expect(response.status).toBe(200);
	expect(response.body).toEqual({
		meta: { statusCode: 200, message: 'Aye aye, captain!' },
	});
});
