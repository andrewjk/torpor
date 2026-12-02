import { queryByText } from "@testing-library/dom";
import path from "node:path";
import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import $watch from "../../src/watch/$watch";
import type Region from "../../src/types/Region";
import type SlotRender from "../../src/types/SlotRender";
import importComponent from "../importComponent";
import Component from "../../src/types/Component";
import fillLayoutSlot from "../../src/render/fillLayoutSlot";
import clearLayoutSlot from "../../src/render/clearLayoutSlot";
import mount from "../../src/render/mount";

// A layout whose header follows the page's data: it branches on
// `$props.data.bare` (e.g. a page asking for the header to be left out) and
// shows `$props.data.title`. This is what the client router relies on when it
// keeps a layout on screen across navigations: it points the layout's
// `$props.data` at each new page's merged load data, and the layout's effects
// -- which read `$props.data` reactively -- re-render it.
const layoutSource = `
export default function Layout($props: any) {
	@render {
		<main>
			@if ($props.data.bare) {
				<span>no header</span>
			} else {
				<header>{$props.data.title}</header>
			}
			<slot />
		</main>
	}
}
`;

const pageSource = `
export default function Page($props: any) {
	@render {
		<p>{$props.message}</p>
	}
}
`;

test("a layout re-renders when its props' data is pointed at a new page", async () => {
	const container = document.createElement("div");
	document.body.appendChild(container);

	const layoutComponent = (await importComponent(
		import.meta.filename,
		layoutSource,
		"client",
	)) as Component;
	const pageComponent = (await importComponent(
		import.meta.filename,
		pageSource,
		"client",
	)) as Component;

	// The reactive props a navigation passes to the layout (nav/navigate.ts
	// wraps them in `$watch`)
	const props = $watch<Record<PropertyKey, any>>({
		data: { bare: false, title: "Home" },
		form: undefined,
	});

	// The slot region created by rendering the page into the layout's slot.
	let slotRegion: Region | null = null;
	const pageSlot: SlotRender = (_s, _c, parent, anchor) => {
		slotRegion = fillLayoutSlot(pageComponent, (() => {}) as SlotRender, parent, anchor, {
			message: "home page",
		});
	};

	mount(container, layoutComponent, props, { _: pageSlot });

	expect(queryByText(container, "Home")).not.toBeNull();
	expect(queryByText(container, "home page")).not.toBeNull();

	// Simulate a client navigation that reuses this layout: the router clears
	// the slot, points the layout's props at the new page's data, then fills
	// the slot with the new page
	const parent = slotRegion!.startNode!.parentNode as HTMLElement;
	clearLayoutSlot(slotRegion!);
	props.data = { bare: true, title: "Other" };
	fillLayoutSlot(pageComponent, (() => {}) as SlotRender, parent, null, { message: "other page" });

	// The header followed the new page's data (the @if branch switched)...
	expect(queryByText(container, "no header")).not.toBeNull();
	expect(queryByText(container, "Home")).toBeNull();
	// ...and the new page content replaced the old in the slot
	expect(queryByText(container, "other page")).not.toBeNull();
	expect(queryByText(container, "home page")).toBeNull();
});

// Pages that read nested data without `?.`, as a page can when its own load
// always provides it
const pageASource = `
export default function PageA($props: any) {
	@render {
		<p>{$props.data.account.name}</p>
	}
}
`;

const pageBSource = `
export default function PageB($props: any) {
	@render {
		<p>count {$props.data.count}</p>
	}
}
`;

test("the old page isn't re-rendered with the new page's data", async () => {
	const container = document.createElement("div");
	document.body.appendChild(container);

	const layoutComponent = (await importComponent(
		import.meta.filename,
		layoutSource,
		"client",
	)) as Component;
	const pageA = (await importComponent(
		path.join(import.meta.dirname, "layout-props-page-a.test.ts"),
		pageASource,
		"client",
	)) as Component;
	const pageB = (await importComponent(
		path.join(import.meta.dirname, "layout-props-page-b.test.ts"),
		pageBSource,
		"client",
	)) as Component;

	// The router passes the layout's props on to the page in its slot, so
	// both read the same object
	const props = $watch<Record<PropertyKey, any>>({
		data: { title: "Account", account: { name: "Ada" } },
		form: undefined,
	});

	let slotRegion: Region | null = null;
	mount(container, layoutComponent, props, {
		_: (_s, _c, parent, anchor) => {
			slotRegion = fillLayoutSlot(pageA, (() => {}) as SlotRender, parent, anchor, props);
		},
	});
	expect(queryByText(container, "Ada")).not.toBeNull();

	// Navigate to page B, whose data has a different shape, in the router's
	// order: clear page A, then point the props at B's data, then fill
	const parent = slotRegion!.startNode!.parentNode as HTMLElement;
	clearLayoutSlot(slotRegion!);
	props.data = { title: "Counts", count: 1 };
	fillLayoutSlot(pageB, (() => {}) as SlotRender, parent, null, props);

	expect(queryByText(container, "count 1")).not.toBeNull();
	expect(queryByText(container, "Ada")).toBeNull();
	expect(queryByText(container, "Counts")).not.toBeNull();
});
