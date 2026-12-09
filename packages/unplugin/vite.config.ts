import { defineConfig, UserConfig } from "vite-plus";
import { packOptions } from "../../packOptions.ts";

export default defineConfig({
	pack: {
		...packOptions,
		entry: ["src/*.ts"],
	},
}) satisfies UserConfig as UserConfig;
