import path from "node:path";
import { expect, test } from "vite-plus/test";
import hydrate from "../../src/render/hydrate";
import mount from "../../src/render/mount";
import serverHtml from "../../src/render/serverHtml";
import unmount from "../../src/render/unmount";
import $watch from "../../src/watch/$watch";
import importComponent from "../importComponent";

// A layout-like component that shows a header, a component and a footer, and
// a count that changes
const source = `
export default function Shell($props: any) {
	let $state = $watch({ count: 0 });
	@render {
		<header>head {$state.count}</header>
		<button onclick={() => $state.count++}>more</button>
		@if ($props.show) {
			<@component self={$props.Page} />
		}
		<footer>foot</footer>
	}
}
`;

function text(container: HTMLElement) {
	return container.textContent!.replace(/\s+/g, " ").trim();
}

function loadShell(env: "client" | "server") {
	return importComponent(path.join(import.meta.dirname, "shell.test.ts"), source, env);
}

test("server html is added when rendered in the browser", async () => {
	const Shell = await loadShell("client");
	const seen: string[][] = [];
	let removed = 0;
	const Page = serverHtml("<p>one</p> <p>two</p>", (nodes) => {
		seen.push(nodes.map((node) => node.textContent ?? ""));
		return () => removed++;
	});
	const props = $watch({ Page, show: true });

	const container = document.createElement("div");
	mount(container, Shell, props);
	expect(text(container)).toBe("head 0 more one two foot");
	expect(seen).toEqual([["one", " ", "two"]]);

	// Removed with the block around it
	props.show = false;
	expect(text(container)).toBe("head 0 more foot");
	expect(removed).toBe(1);
	unmount(container);
});

test("server html is kept as it is when hydrating", async () => {
	const ServerShell = await loadShell("server");
	const Shell = await loadShell("client");

	// The server renders the real page in the markers that the client's
	// serverHtml expects
	const ServerPage = async () => ({
		body: `<![><!^0><p class="mine">one</p> <p>two</p><!]><!>`,
		head: "",
	});
	const { body } = await ServerShell({ Page: ServerPage, show: true });
	const container = document.createElement("div");
	container.innerHTML = body;
	document.body.appendChild(container);
	const kept = container.querySelector(".mine");

	let seen: ChildNode[] = [];
	let removed = 0;
	const Page = serverHtml("<p>not used</p>", (nodes) => {
		seen = nodes;
		return () => removed++;
	});
	const props = $watch({ Page, show: true });
	hydrate(container, Shell, props);
	expect(text(container)).toBe("head 0 more one two foot");
	// The same nodes
	expect(container.querySelector(".mine")).toBe(kept);
	expect(seen[0]).toBe(kept);
	expect(seen.length).toBe(3);

	// The rest of the shell is hydrated
	container.querySelector("button")!.click();
	expect(text(container)).toBe("head 1 more one two foot");

	// Removed with the block around it
	props.show = false;
	expect(text(container)).toBe("head 1 more foot");
	expect(removed).toBe(1);

	// And can be shown again (rendered in the browser this time)
	props.show = true;
	expect(text(container)).toBe("head 1 more not used foot");
	unmount(container);
	container.remove();
});

test("empty server html", async () => {
	const ServerShell = await loadShell("server");
	const Shell = await loadShell("client");
	const ServerPage = async () => ({ body: `<![><!^0><!]><!>`, head: "" });
	const { body } = await ServerShell({ Page: ServerPage, show: true });
	const container = document.createElement("div");
	container.innerHTML = body;
	const props = $watch({ Page: serverHtml(""), show: true });
	hydrate(container, Shell, props);
	expect(text(container)).toBe("head 0 more foot");
	props.show = false;
	props.show = true;
	expect(text(container)).toBe("head 0 more foot");
	unmount(container);
});

const ISLANDS = Symbol.for("torp.islands");
const SOURCE = Symbol.for("torp.source");

function sourced(
	source: string,
	render: (props: any, context: any) => Promise<{ body: string; head: string }>,
) {
	(render as any)[SOURCE] = source;
	return render;
}

test("in a server page, a lazy component is an island", async () => {
	const { default: serverLazy } = await import("../../src/ssr/serverLazy");
	// The island has a lazy component of its own, which is part of it
	const Inner = serverLazy(async () =>
		sourced("src/Inner.torp", async () => ({ body: "<i>inner</i>", head: "" })),
	);
	const Counter = serverLazy(
		async () =>
			sourced("src/Counter.torp", async (props: any, context: any) => {
				const inner = await Inner({}, context);
				return { body: `<b>${props.start}</b>${inner.body}`, head: "<style id='c'></style>" };
			}),
		{ hydrate: "visible" },
	);

	const island = await Counter({ start: 5, label: `"quoted" & <tagged>` }, { [ISLANDS]: true });
	expect(island.body).toBe(
		`<t-island data-module="src/Counter.torp" data-hydrate="visible" ` +
			`data-props="{&quot;start&quot;:5,&quot;label&quot;:&quot;\\&quot;quoted\\&quot; &amp; &lt;tagged>&quot;}" style="display:contents">` +
			`<b>5</b><![><!^0><![><i>inner</i><!]><!><!]><!></t-island>`,
	);
	// Not preloaded, as it hydrates later
	expect(island.head).toBe("<style id='c'></style>");

	// Outside a server page, it's an ordinary lazy component
	const plain = await Counter({ start: 1 }, {});
	expect(plain.body).toBe(
		`<![><!^0><![><b>1</b><![><!^0><![><i>inner</i><!]><!><!]><!><!]><!><!]><!>`,
	);
});

test("an island can't be given functions or slot content", async () => {
	const { default: serverLazy } = await import("../../src/ssr/serverLazy");
	const Island = serverLazy(async () =>
		sourced("src/Island.torp", async () => ({ body: "", head: "" })),
	);
	await expect(Island({ onclick: () => 1 }, { [ISLANDS]: true })).rejects.toThrow(
		"can't be given a function (in its `onclick` prop)",
	);
	await expect(
		Island({}, { [ISLANDS]: true }, { _: async () => "content" } as any),
	).rejects.toThrow("can't be given slot content");
});
