import { defineConfig, UserConfig } from "vite-plus";
import { packOptions } from "../../../packOptions.ts";

export default defineConfig({
	pack: {
		...packOptions,
		entry: {
			index: "src/index.ts",
			runtime: "src/runtime.ts",
		},
		// The Electron main/preload scripts are shipped verbatim and copied into
		// the site's dist/electron output by the adapter's postbuild hook
		copy: [
			{ from: "src/main.mjs", to: "dist" },
			{ from: "src/dev-main.mjs", to: "dist" },
			{ from: "src/preload.cjs", to: "dist" },
		],
	},
}) satisfies UserConfig as UserConfig;
