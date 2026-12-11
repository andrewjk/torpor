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

const ISLANDS = Symbol.for("torp.Islands");
const SOURCE = Symbol.for("torp.Source");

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

	const island = await Counter({ start: 5, label: `"quoted" & <tagged> -->` }, { [ISLANDS]: true });
	expect(island.body).toBe(
		`<!--t-island:{"module":"src/Counter.torp","hydrate":"visible",` +
			`"props":{"start":5,"label":"\\"quoted\\" & \\u003Ctagged\\u003E --\\u003E"}}-->` +
			`<b>5</b><![><!^0><![><i>inner</i><!]><!><!]><!><!--/t-island-->`,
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

const counterSource = `
export default function Counter($props: any) {
	let $state = $watch({ count: $props.start });
	@render {
		<button onclick={() => $state.count++}>{$state.count}</button>
		@if ($state.count > $props.start) {
			<span>more</span>
		}
	}
}
`;

test("components can be hydrated between nodes, sharing a parent", async () => {
	const { hydrateBetween } = await import("../../src/render/hydrate");
	const Server = await importComponent(
		path.join(import.meta.dirname, "counter.test.ts"),
		counterSource,
		"server",
	);
	const Counter = await importComponent(
		path.join(import.meta.dirname, "counter.test.ts"),
		counterSource,
		"client",
	);
	const a = (await Server({ start: 1 })).body;
	const b = (await Server({ start: 5 })).body;
	const container = document.createElement("div");
	container.innerHTML = `<p>page</p><!--a-->${a}<!--/a--><p>between</p><!--b-->${b}<!--/b-->`;
	document.body.appendChild(container);
	const comments = Array.from(container.childNodes).filter((node) => node.nodeType === 8);
	const [startA, endA, startB, endB] = comments.filter((node) =>
		/^\/?[ab]$/.test((node as Comment).data),
	);
	const buttons = container.querySelectorAll("button");

	const disposeA = hydrateBetween(startA, endA, Counter, { start: 1 });
	const disposeB = hydrateBetween(startB, endB, Counter, { start: 5 });
	// The same nodes
	expect(container.querySelectorAll("button")[0]).toBe(buttons[0]);

	// Nodes added later go before the end node
	buttons[0].click();
	expect(buttons[0].textContent).toBe("2");
	const spans = () => Array.from(container.querySelectorAll("span"));
	expect(spans()).toHaveLength(1);
	const before = (a: Node, b: Node) =>
		!!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
	expect(before(startA, spans()[0]) && before(spans()[0], endA)).toBe(true);
	buttons[1].click();
	expect(buttons[1].textContent).toBe("6");
	expect(spans()).toHaveLength(2);
	expect(before(startB, spans()[1]) && before(spans()[1], endB)).toBe(true);

	// Disposing one leaves the other working, and the nodes in place
	disposeA();
	buttons[0].click();
	expect(buttons[0].textContent).toBe("2");
	buttons[1].click();
	expect(buttons[1].textContent).toBe("7");
	disposeB();
	container.remove();
});
