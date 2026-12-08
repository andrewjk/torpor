import { configDefaults, defineConfig } from "vite-plus";

export default defineConfig({
	test: {
		// The template's tests run in a scaffolded app, with its dependencies
		// installed; they aren't installed here
		exclude: [...configDefaults.exclude, "template/**"],
		passWithNoTests: true,
	},
});
