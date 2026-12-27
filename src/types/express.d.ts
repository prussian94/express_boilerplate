declare namespace Express {
	/** Set by authMiddleware on routes that need a token. */
	interface Request {
		userId?: string;
		token?: string;
	}
}
