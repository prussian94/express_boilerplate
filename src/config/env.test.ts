import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.ts';

describe('parseEnv', () => {
	it('uses defaults for missing and empty values', () => {
		const env = parseEnv({ PORT: '', JWT_SECRET: '' });

		expect(env).toMatchObject({
			NODE_ENV: 'development',
			PORT: 3000,
			API_VERSION: 'v1',
			DOCS_ENABLED: true,
		});
		expect(env.JWT_SECRET).toBeUndefined();
	});

	it('converts values to their types', () => {
		const env = parseEnv({ PORT: '8080', DOCS_ENABLED: 'false' });

		expect(env.PORT).toBe(8080);
		expect(env.DOCS_ENABLED).toBe(false);
	});

	it('names every invalid variable without showing its value', () => {
		const parse = () => parseEnv({ PORT: 'abc', JWT_SECRET: 'too-short' });

		expect(parse).toThrow(/PORT[^]*JWT_SECRET/);
		expect(parse).not.toThrow(/too-short/);
	});
});
