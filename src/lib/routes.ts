import type { Router } from 'express';
import type { z } from 'zod';
import { type AuthType, authMiddleware } from '../middleware/auth.ts';
import { type RequestSchemas, validate } from '../middleware/validation.ts';
import { documentRoute } from './openapi.ts';
import { type Handler, routeHelper } from './responses.ts';

export interface RouteDefinition<
	S extends RequestSchemas,
	R extends z.ZodType,
> {
	method: 'get' | 'post' | 'put' | 'patch' | 'delete';
	/** Relative to the API prefix, such as "/users/:id". */
	path: string;
	auth: AuthType;
	summary: string;
	/** Validates the request, and gives req.params, req.query and req.body their types. */
	request?: S;
	/** The type of the returned data. Used for type checks and docs, not checked at runtime. */
	response?: R;
	/** Used when the handler does not return a status code. Defaults to 200. */
	statusCode?: number;
	handler: Handler<S, z.output<R>>;
}

/** Adds a route to the router and to the API docs. */
export function addRoute<S extends RequestSchemas, R extends z.ZodType>(
	router: Router,
	route: RouteDefinition<S, R>,
) {
	documentRoute(route);

	router[route.method](
		route.path,
		authMiddleware(route.auth),
		validate(route.request ?? {}),
		routeHelper(route.handler, route.statusCode),
	);
}
