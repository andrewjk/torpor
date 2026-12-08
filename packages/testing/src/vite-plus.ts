import { afterEach } from "vite-plus/test";
import { cleanup } from "./render.ts";

/**
 * Cleans up the components that `render` rendered after each test, for
 * projects that run their tests with Vite+ (`vp test`). Import it in a setup
 * file (`test.setupFiles: ["@torpor/testing/vite-plus"]`), or at the top of a
 * test file.
 */
afterEach(() => {
	cleanup();
});
