import torpor from "@torpor/vite";
import { defineConfig, UserConfig } from "vite-plus";
import { packOptions } from "../../packOptions.ts";

export default defineConfig({
	pack: {
		...packOptions,
		entry: ["src/index.ts", "src/vitest.ts", "src/vite-plus.ts"],
		external: ["vitest", "vite-plus", "@torpor/view"],
	},
	plugins: [torpor()],
	test: {
		environment: "jsdom",
		setupFiles: ["./src/vite-plus.ts"],
	},
}) satisfies UserConfig as UserConfig;
