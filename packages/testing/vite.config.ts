import torpor from "@torpor/unplugin/vite";
import { defineConfig, UserConfig } from "vite-plus";

export default defineConfig({
	pack: {
		entry: ["src/index.ts", "src/vitest.ts", "src/vite-plus.ts"],
		external: ["vitest", "vite-plus", "@torpor/view"],
	},
	plugins: [torpor()],
	test: {
		environment: "jsdom",
		setupFiles: ["./src/vite-plus.ts"],
	},
}) satisfies UserConfig as UserConfig;
