import { node } from "@torpor/adapter-node";
import { type PageServerEndPoint, Site } from "@torpor/build";
import { ok } from "@torpor/build/response";

// The smallest realistic site: a layout, two pages that link to each other,
// and a form posting to an action. Its client JS is what @torpor/build adds to
// every site (the router, navigation, form submits, hydration), plus the
// @torpor/view runtime and these few components.

const site = new Site();
site.adapter = node;

site.addRoute("/", {
	page: "./src/Home.torp",
	pageServer: {
		load: async () => ok({ name: "World" }),
		actions: {
			default: async () => ok({ message: "Saved" }),
		},
	} satisfies PageServerEndPoint,
	layout: "./src/Layout.torp",
});
site.addRoute("/about", {
	page: "./src/About.torp",
});

export default site;
