import { afterEach } from "vite-plus/test";
import { cleanup } from "./render.ts";

/**
 * Cleans up the components that `render` rendered after each test. Import it
 * in a Vitest setup file (`test.setupFiles: ["@torpor/testing/vitest"]`), or at
 * the top of a test file.
 */
afterEach(() => {
	cleanup();
});
