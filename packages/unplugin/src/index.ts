import torpor, { shouldTransform } from "@torpor/vite";
import { type UnpluginFactory, type UnpluginInstance } from "unplugin";
import { createUnplugin } from "unplugin";
import type Options from "./types";

/**
 * The Torpor plugin's hooks for unplugin, from the Vite plugin in
 * `@torpor/vite`: its config hooks only apply under Vite, and the rest are
 * shared by every bundler.
 */
export const unpluginFactory: UnpluginFactory<Options | undefined> = (options) => {
	const plugin = torpor(options) as any;
	return {
		name: "unplugin-torpor",
		enforce: "pre",
		vite: {
			config: plugin.config,
			configResolved: plugin.configResolved,
		},
		resolveId: plugin.resolveId,
		load: plugin.load,
		transformInclude: shouldTransform,
		transform: plugin.transform,
	};
};

export const unplugin: UnpluginInstance<Options | undefined, boolean> =
	/* #__PURE__ */ createUnplugin(unpluginFactory);

export default unplugin;
