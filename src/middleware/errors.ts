import type { ErrorRequestHandler, RequestHandler } from 'express';
import { CustomError, Exceptions } from '../lib/errors.ts';
import { CustomResponse } from '../lib/responses.ts';

export const notFoundHandler: RequestHandler = () => {
	throw Exceptions.notFound();
};

export const errorHandler: ErrorRequestHandler = (
	error: unknown,
	_req,
	res,
	next,
) => {
	// Part of the response is already sent, so Express can only close the connection.
	if (res.headersSent) {
		next(error);
		return;
	}

	const customError = toCustomError(error);

	if (customError.statusCode >= 500) {
		// The request logger adds this error to the log line of the request.
		res.err = error instanceof Error ? error : new Error(String(error));
	}

	res.status(customError.statusCode).json(new CustomResponse(customError));
};

function toCustomError(error: unknown): CustomError {
	if (error instanceof CustomError) {
		return error;
	}

	if (isRequestError(error)) {
		return new CustomError({
			message: error.message,
			code: error.status * 100 + 1,
			statusCode: error.status,
		});
	}

	// The client gets no details, because the message can contain internal information.
	return Exceptions.internalServerError();
}

/**
 * Recognizes errors that Express and its body parser raise for bad requests, such as malformed JSON.
 * A 4xx status alone is not enough: errors from HTTP clients can have one too.
 */
function isRequestError(error: unknown): error is Error & { status: number } {
	return (
		error instanceof Error &&
		'status' in error &&
		typeof error.status === 'number' &&
		error.status >= 400 &&
		error.status < 500 &&
		(error instanceof URIError || ('expose' in error && error.expose === true))
	);
}
