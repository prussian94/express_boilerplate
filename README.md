# Express Boilerplate

A starting point for APIs with Express 5 and TypeScript.

## Features

- **One definition per route:** Describe a route once, and it gets validation, types, auth and API docs.
- **Auth:** Verifies JSON Web Tokens, with separate access levels for users and admins.
- **Consistent responses:** All successes and errors have the same JSON format.
- **Safe defaults:** Security headers, CORS, rate limiting, and a check of all environment variables at startup.
- **Logging:** One JSON log line per request, with a request ID.
- **Tooling:** Strict TypeScript, ESLint, Prettier, Vitest, a pre-commit hook and GitHub Actions.

## Getting started

You need Node.js 24.12 or newer.

```sh
git clone https://github.com/prussian94/express_boilerplate.git
cd express_boilerplate
npm install
cp .env.example .env
npm run dev
```

Then open one of these:

- API docs: http://localhost:3000/docs
- Health check: http://localhost:3000/boilerplate/api/v1/application/healthcheck

| Command             | What it does                                                 |
| ------------------- | ------------------------------------------------------------ |
| `npm run dev`       | Runs the app and restarts it when a file changes             |
| `npm run build`     | Compiles the app to `dist`                                   |
| `npm start`         | Runs the compiled app. Set `NODE_ENV=production` on a server |
| `npm test`          | Runs the tests. `npm run test:watch` repeats them on changes |
| `npm run typecheck` | Checks the types                                             |
| `npm run lint`      | Checks the code with ESLint                                  |
| `npm run pretty`    | Formats all files                                            |

## Structure

```
src/
├─ app.ts         Builds the Express app
├─ server.ts      Starts the app, and stops it without dropping requests
├─ config/        Environment variables
├─ features/      One folder per feature, with its routes, controller and tests
├─ lib/           Routes, responses, errors, API docs and logging
├─ middleware/    Auth, validation and error handling
└─ types/         Additions to the types of Express
```

## Adding a feature

This example adds a route that creates users.

1. Describe the data in `src/features/users/users.schemas.ts`:

   ```ts
   import { z } from 'zod';

   export const createUserRequest = {
   	body: z.object({ name: z.string().min(1), email: z.email() }),
   };

   export const createUserResponse = z.object({
   	id: z.uuid(),
   	name: z.string(),
   	email: z.email(),
   });
   ```

2. Write the controller in `src/features/users/users.controller.ts`. The request is already validated, and `body` has the type of the schema.

   ```ts
   import { randomUUID } from 'node:crypto';
   import { Exceptions } from '../../lib/errors.ts';
   import type { CustomRequest } from '../../middleware/validation.ts';
   import type { createUserRequest } from './users.schemas.ts';

   export function createUser({
   	body,
   }: CustomRequest<typeof createUserRequest>) {
   	if (body.name === 'admin') {
   		throw Exceptions.badRequest('This name is not allowed.');
   	}

   	return {
   		status: { message: 'User created.' },
   		data: { id: randomUUID(), ...body },
   	};
   }
   ```

3. Define the route in `src/features/users/users.routes.ts`:

   ```ts
   import { Router } from 'express';
   import { addRoute } from '../../lib/routes.ts';
   import { AuthType } from '../../middleware/auth.ts';
   import { createUser } from './users.controller.ts';
   import { createUserRequest, createUserResponse } from './users.schemas.ts';

   export const usersRouter = Router();

   addRoute(usersRouter, {
   	method: 'post',
   	path: '/users',
   	auth: AuthType.ADMIN_AUTH,
   	summary: 'Create a user',
   	request: createUserRequest,
   	response: createUserResponse,
   	statusCode: 201,
   	handler: createUser,
   });
   ```

4. Add `api.use(usersRouter);` to `src/app.ts`, at the comment for your own features.

For responses that are not JSON, such as files, add a normal Express route to the router instead.

## Responses and errors

A controller returns `data`, `status` and `pagination`, all of them optional. The client gets:

```json
{
	"data": { "id": "0b0ff5a4-…", "name": "Ada", "email": "ada@example.com" },
	"meta": { "statusCode": 201, "message": "User created." }
}
```

To respond with an error, throw one of the `Exceptions` in `src/lib/errors.ts`, and add your own there:

```json
{
	"meta": { "statusCode": 404, "message": "Not found.", "code": 40401 }
}
```

If the request is not valid, the response also has a list of `errors`, each with a `path` and a `message`. Any other error is logged, and the client only gets a general 500 response.

## Auth

| Type         | Who has access                                   |
| ------------ | ------------------------------------------------ |
| `NO_AUTH`    | Everyone                                         |
| `USER_AUTH`  | Everyone with a valid token                      |
| `ADMIN_AUTH` | Everyone with a valid token and the role `admin` |

Clients send the token in the header `Authorization: Bearer <token>`. It must be signed with `JWT_SECRET` (HS256) and have an expiry time. In controllers, its subject is available as `req.userId`.

This project verifies tokens, but does not create them. Your login code can do it like this:

```ts
import { SignJWT } from 'jose';
import { env } from '../../config/env.ts';

const token = await new SignJWT({ role: 'admin' })
	.setProtectedHeader({ alg: 'HS256' })
	.setSubject('user-1')
	.setExpirationTime('1h')
	.sign(new TextEncoder().encode(env.JWT_SECRET));
```

If your tokens come from an identity provider such as Auth0 or Keycloak, use its public keys instead of a secret. In `src/middleware/auth.ts`:

1. Remove the check of `JWT_SECRET`.
2. Import `createRemoteJWKSet` from `jose`, and set `key` to `createRemoteJWKSet(new URL('<JWKS URL of the provider>'))`.
3. Replace `HS256` with the algorithm of the provider, usually `RS256`.

Then set `JWT_ISSUER` and `JWT_AUDIENCE`. Without them, the app also accepts tokens that the provider issued for other apps.

## Configuration

[`.env.example`](.env.example) lists all environment variables. If one is not valid, the app does not start and tells you why.

Behind a load balancer or another proxy, set `TRUST_PROXY`. Otherwise all clients share one rate limit.

## Contributing

Pull requests are welcome. For major changes, please open an issue first to discuss what you would like to change.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
