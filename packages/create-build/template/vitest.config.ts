import torpor from "@torpor/unplugin/vite";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite-plus";

export default defineConfig({
	// Compile .torp files for the browser, as the dev server does
	plugins: [torpor()],
	resolve: {
		alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
	},
	test: {
		environment: "jsdom",
		// Removes rendered components after each test
		setupFiles: ["@torpor/testing/vite-plus"],
	},
});
