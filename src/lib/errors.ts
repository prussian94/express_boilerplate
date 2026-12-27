/** One problem in a request, such as a missing field. */
export interface ErrorDetail {
	path: string;
	message: string;
}

interface ErrorObject {
	message: string;
	code: number;
	statusCode: number;
}

interface CustomErrorOptions extends ErrorOptions {
	errors?: ErrorDetail[];
}

export class CustomError extends Error {
	override readonly name = 'CustomError';
	readonly code: number;
	readonly statusCode: number;
	readonly errors: ErrorDetail[] | undefined;

	constructor(
		{ message, code, statusCode }: ErrorObject,
		options?: CustomErrorOptions,
	) {
		super(message, options);
		this.code = code;
		this.statusCode = statusCode;
		this.errors = options?.errors;
	}
}

/** Creates a new error on every call, so that its stack trace shows where it was thrown. */
function exception(defaults: ErrorObject) {
	return (message = defaults.message, options?: CustomErrorOptions) =>
		new CustomError({ ...defaults, message }, options);
}

export const Exceptions = {
	badRequest: exception({
		message: 'Bad request.',
		code: 40001,
		statusCode: 400,
	}),
	invalidCredentials: exception({
		message: 'Invalid credentials.',
		code: 40101,
		statusCode: 401,
	}),
	forbidden: exception({
		message: 'Forbidden.',
		code: 40301,
		statusCode: 403,
	}),
	notFound: exception({
		message: 'Not found.',
		code: 40401,
		statusCode: 404,
	}),
	tooManyRequests: exception({
		message: 'Too many requests.',
		code: 42901,
		statusCode: 429,
	}),
	internalServerError: exception({
		message: 'Internal server error.',
		code: 50001,
		statusCode: 500,
	}),
	serviceUnavailable: exception({
		message: 'Service unavailable.',
		code: 50301,
		statusCode: 503,
	}),
};
