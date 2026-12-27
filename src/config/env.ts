import { z } from 'zod';

const schema = z
	.object({
		NODE_ENV: z
			.enum(['development', 'test', 'production'])
			.default('development'),
		PORT: z.coerce.number().int().min(0).max(65535).default(3000),
		API_VERSION: z
			.string()
			.regex(/^[\w.-]+$/)
			.default('v1'),
		LOG_LEVEL: z
			.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
			.default('info'),
		DOCS_ENABLED: z.stringbool().optional(),
		CORS_ORIGINS: z
			.string()
			.transform((value) =>
				value === '*' ? value : value.split(',').map((origin) => origin.trim()),
			)
			.default([]),
		TRUST_PROXY: z.coerce.number().int().min(0).default(0),
		RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(100),
		JWT_SECRET: z.string().min(32).optional(),
		JWT_ISSUER: z.string().optional(),
		JWT_AUDIENCE: z.string().optional(),
	})
	.transform((env) => ({
		...env,
		DOCS_ENABLED: env.DOCS_ENABLED ?? env.NODE_ENV !== 'production',
	}));

export function parseEnv(variables: NodeJS.ProcessEnv) {
	// An empty value, such as "PORT=" in .env, counts as not set.
	const result = schema.safeParse(
		Object.fromEntries(
			Object.entries(variables).filter(([, value]) => value !== ''),
		),
	);

	if (!result.success) {
		throw new Error(
			`Invalid environment variables:\n${z.prettifyError(result.error)}`,
		);
	}

	return result.data;
}

export const env = parseEnv(process.env);
