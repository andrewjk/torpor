import { defineConfig, UserConfig } from "vite-plus";
import { packOptions } from "../../packOptions.ts";

export default defineConfig({
	pack: {
		...packOptions,
		entry: ["src/index.ts"],
		copy: {
			from: "src/grammar.json",
			to: "dist",
		},
	},
}) satisfies UserConfig as UserConfig;
