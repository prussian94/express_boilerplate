export function healthCheck() {
	// To report a problem, throw an error instead, such as Exceptions.serviceUnavailable().
	return {
		status: {
			message: 'Aye aye, captain!',
			statusCode: 200,
		},
	};
}
