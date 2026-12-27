import type { RequestHandler } from 'express';
import type {
	CustomRequest,
	RequestSchemas,
} from '../middleware/validation.ts';
import type { ErrorDetail } from './errors.ts';

interface Status {
	statusCode?: number;
	message?: string;
	code?: number;
}

interface ResponseData<T> extends Status {
	data?: T;
	pagination?: string;
	errors?: ErrorDetail[];
}

/** The JSON body of every API response. */
export class CustomResponse<T> {
	data?: T;
	pagination?: string;
	meta: Status;
	errors?: ErrorDetail[];

	constructor(response: ResponseData<T>) {
		this.data = response.data;
		this.pagination = response.pagination;
		this.meta = {
			statusCode: response.statusCode,
			message: response.message,
			code: response.code,
		};
		this.errors = response.errors;
	}
}

export interface HandlerResult<T> {
	status?: Status;
	data?: T;
	pagination?: string;
}

export type Handler<S extends RequestSchemas, T> = (
	req: CustomRequest<S>,
) => HandlerResult<T> | void | Promise<HandlerResult<T> | void>;

/** Sends what the handler returns as a CustomResponse. */
export function routeHelper<S extends RequestSchemas, T>(
	handler: Handler<S, T>,
	defaultStatusCode = 200,
): RequestHandler {
	return async (req, res) => {
		const result = (await handler(req as unknown as CustomRequest<S>)) ?? {};
		const { status, data, pagination } = result;
		const statusCode = status?.statusCode ?? defaultStatusCode;

		res
			.status(statusCode)
			.json(new CustomResponse({ ...status, statusCode, data, pagination }));
	};
}
