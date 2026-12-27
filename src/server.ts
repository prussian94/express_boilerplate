import { app } from './app.ts';
import { env } from './config/env.ts';
import { logger } from './lib/logger.ts';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const server = app.listen(env.PORT, (error) => {
	// Express also calls this when the server cannot start, for example because the port is in use.
	if (error) {
		logger.fatal(error, 'Could not start the server');
		process.exit(1);
	}

	logger.info(`App listening on port ${env.PORT}`);
});

function shutdown(signal: NodeJS.Signals) {
	logger.info(`${signal} received, waiting for open requests to finish`);

	setTimeout(() => {
		logger.error('Open requests took too long, exiting anyway');
		process.exit(1);
	}, SHUTDOWN_TIMEOUT_MS).unref();

	server.close(() => {
		// Close database connections and other resources here.
		process.exit(0);
	});

	// close() only ends connections that are idle right now. This ends the others after their request.
	setInterval(() => {
		server.closeIdleConnections();
	}, 100);
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
