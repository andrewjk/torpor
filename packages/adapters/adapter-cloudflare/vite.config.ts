import { defineConfig, UserConfig } from "vite-plus";
import { packOptions } from "../../../packOptions.ts";

export default defineConfig({
	pack: {
		...packOptions,
		entry: ["src/index.ts"],
		copy: [
			"src/_worker.ts",
			{
				from: "src/_worker.ts",
				to: "dist",
			},
			"src/_worker.dev.ts",
		],
	},
}) satisfies UserConfig as UserConfig;
