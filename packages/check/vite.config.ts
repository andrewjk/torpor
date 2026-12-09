import { defineConfig, UserConfig } from "vite-plus";
import { packOptions } from "../../packOptions.ts";

export default defineConfig({
	pack: {
		...packOptions,
		entry: ["src/index.ts", "src/bin/index.ts"],
		external: ["typescript"],
		onSuccess: "npm run build:fix",
	},
}) satisfies UserConfig as UserConfig;
