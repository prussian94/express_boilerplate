import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		include: ['src/**/*.test.ts'],
		env: {
			LOG_LEVEL: 'silent',
			JWT_SECRET: 'test-secret-with-at-least-32-characters',
		},
	},
});
