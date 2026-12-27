// Starts Vitest from its real path. Without this, all tests fail on Windows when the terminal is in
// "c:\" instead of "C:\", which is common in VS Code: https://github.com/vitest-dev/vitest/issues/11872
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

await import(
	pathToFileURL(realpathSync.native('node_modules/vitest/vitest.mjs')).href
);
