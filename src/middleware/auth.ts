import type { RequestHandler } from 'express';
import { errors, jwtVerify } from 'jose';
import { env } from '../config/env.ts';
import { Exceptions } from '../lib/errors.ts';

export const AuthType = {
	NO_AUTH: 'NO_AUTH',
	USER_AUTH: 'USER_AUTH',
	ADMIN_AUTH: 'ADMIN_AUTH',
} as const;

export type AuthType = (typeof AuthType)[keyof typeof AuthType];

/** The "role" claim that a token needs. With undefined, any valid token is enough. */
const requiredRole: Record<
	Exclude<AuthType, typeof AuthType.NO_AUTH>,
	string | undefined
> = {
	USER_AUTH: undefined,
	ADMIN_AUTH: 'admin',
};

export function authMiddleware(authType: AuthType): RequestHandler {
	if (authType === AuthType.NO_AUTH) {
		return (_req, _res, next) => {
			next();
		};
	}

	// Checked when the route is defined, so that the app does not start without it.
	if (!env.JWT_SECRET) {
		throw new Error(`Set JWT_SECRET to use routes with ${authType}.`);
	}

	const key = new TextEncoder().encode(env.JWT_SECRET);
	const role = requiredRole[authType];

	return async (req, res, next) => {
		const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];

		if (!token) {
			res.set('WWW-Authenticate', 'Bearer');
			throw Exceptions.invalidCredentials();
		}

		try {
			const { payload } = await jwtVerify(token, key, {
				algorithms: ['HS256'],
				requiredClaims: ['sub', 'exp'],
				issuer: env.JWT_ISSUER,
				audience: env.JWT_AUDIENCE,
			});

			if (role && payload.role !== role) {
				throw Exceptions.forbidden();
			}

			req.userId = payload.sub;
			req.token = token;
		} catch (error) {
			if (error instanceof errors.JOSEError) {
				res.set('WWW-Authenticate', 'Bearer error="invalid_token"');
				throw Exceptions.invalidCredentials(undefined, { cause: error });
			}
			throw error;
		}

		next();
	};
}
