import { type ViteUserConfigFnObject, defineConfig } from "vite-plus";

export default defineConfig(() => ({
	test: {
		projects: ["packages/*", "packages/adapters/*", "packages/drivers/*", "examples/*"],
	},
})) satisfies ViteUserConfigFnObject as ViteUserConfigFnObject;
