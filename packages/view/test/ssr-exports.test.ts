import { expect, test } from "vite-plus/test";
import * as client from "../src/index";
import * as server from "../src/ssr";

// Client exports the server entry doesn't need: HMR helpers only appear in dev
// client builds, and setUrlRewriter is only called from @torpor/build's client
// entry
const CLIENT_ONLY = new Set(["setUrlRewriter", "t_hmr_apply", "t_hmr_script_end", "t_hmr_wrap"]);

test("the server entry has every client export", () => {
	// On the server, `@torpor/view` resolves to the server entry, so a client
	// module that ends up in a server bundle fails the build if an import is
	// missing
	const missing = Object.keys(client).filter((name) => !CLIENT_ONLY.has(name) && !(name in server));
	expect(missing).toEqual([]);
});
