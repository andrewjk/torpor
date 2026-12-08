import torpor from "@torpor/unplugin/vite";
import { defineConfig, UserConfig } from "vite-plus";

export default defineConfig({
	pack: {
		entry: ["src/index.ts", "src/vitest.ts"],
		external: ["vitest", "@torpor/view"],
	},
	plugins: [torpor()],
	test: {
		environment: "jsdom",
		setupFiles: ["./src/vitest.ts"],
	},
}) satisfies UserConfig as UserConfig;
