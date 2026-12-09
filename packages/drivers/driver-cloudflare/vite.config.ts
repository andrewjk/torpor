import { defineConfig, UserConfig } from "vite-plus";
import { packOptions } from "../../../packOptions.ts";

export default defineConfig({
	pack: {
		...packOptions,
		entry: ["src/index.ts", "src/defaults.ts"],
	},
}) satisfies UserConfig as UserConfig;
