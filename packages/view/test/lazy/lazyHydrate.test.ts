import path from "node:path";
import { afterEach, expect, test, vi } from "vite-plus/test";
import hydrate from "../../src/render/hydrate";
import lazy from "../../src/render/lazy";
import mount from "../../src/render/mount";
import unmount from "../../src/render/unmount";
import serverLazy from "../../src/ssr/serverLazy";
import importComponent from "../importComponent";

// The component that's loaded lazily
const childSource = `
export default function DeferredChild($props: { name: string }) {
	let $state = $watch({ count: 0 });
	@render {
		<button onclick={() => $state.count++}>{$props.name} {$state.count}</button>
	}
}
`;

// Renders two instances of the lazy component
const source = `
export default function Deferred($props: any) {
	@render {
		<p>before</p>
		<@component self={$props.Child} name="One" />
		<@component self={$props.Child} name="Two" />
		<p>after</p>
	}
}
`;

const parentPath = path.join(import.meta.dirname, "lazy-hydrate-parent.test.ts");
const childPath = path.join(import.meta.dirname, "lazy-hydrate-child.test.ts");

/** A fake IntersectionObserver, whose elements the test scrolls into view. */
class FakeObserver {
	static instances: FakeObserver[] = [];
	elements: Element[] = [];
	disconnected = false;
	callback: (entries: { isIntersecting: boolean }[]) => void;
	constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
		this.callback = callback;
		FakeObserver.instances.push(this);
	}
	observe(element: Element) {
		this.elements.push(element);
	}
	disconnect() {
		this.disconnected = true;
	}
	show() {
		this.callback([{ isIntersecting: true }]);
	}
}

afterEach(() => {
	vi.unstubAllGlobals();
	FakeObserver.instances = [];
});

async function settle() {
	for (let i = 0; i < 5; i++) await Promise.resolve();
	await new Promise((r) => setTimeout(r, 0));
}

function text(container: HTMLElement) {
	return container.textContent!.replace(/\s+/g, " ").trim();
}

/** Renders the page on the server and puts it in a container, as a browser would. */
async function serverPage(hydrateWhen?: "idle" | "visible") {
	const serverChild = await importComponent(childPath, childSource, "server");
	const serverComponent = await importComponent(parentPath, source, "server");
	const tagged = (...args: any[]) => serverChild(...args);
	(tagged as any)[Symbol.for("torp.source")] = "src/DeferredChild.torp";
	const { body, head } = await serverComponent({
		Child: serverLazy(async () => tagged, { hydrate: hydrateWhen }),
	});
	const container = document.createElement("div");
	container.innerHTML = body;
	document.body.appendChild(container);
	return { container, head };
}

test("visible: each instance loads and hydrates when it scrolls into view", async () => {
	vi.stubGlobal("IntersectionObserver", FakeObserver);
	const clientChild = await importComponent(childPath, childSource, "client");
	const clientComponent = await importComponent(parentPath, source, "client");
	const { container } = await serverPage("visible");
	const [serverOne, serverTwo] = container.querySelectorAll("button");

	let loads = 0;
	const Child = lazy(
		async () => {
			loads++;
			return { default: clientChild };
		},
		{ hydrate: "visible" },
	);
	hydrate(container, clientComponent, { Child });
	await settle();

	// Nothing loads until something is visible, and the server's HTML stays
	expect(loads).toBe(0);
	expect(text(container)).toBe("before One 0 Two 0 after");
	expect(FakeObserver.instances).toHaveLength(2);
	expect(FakeObserver.instances[0].elements).toEqual([serverOne]);
	expect(FakeObserver.instances[1].elements).toEqual([serverTwo]);
	serverOne.click();
	expect(text(container)).toBe("before One 0 Two 0 after");

	// The first scrolls into view: it loads and hydrates, the second waits
	FakeObserver.instances[0].show();
	await settle();
	expect(loads).toBe(1);
	expect(FakeObserver.instances[0].disconnected).toBe(true);
	serverOne.click();
	serverTwo.click();
	expect(text(container)).toBe("before One 1 Two 0 after");

	// The second hydrates when it's visible, with the code already loaded
	FakeObserver.instances[1].show();
	await settle();
	expect(loads).toBe(1);
	serverTwo.click();
	expect(text(container)).toBe("before One 1 Two 1 after");
	expect(container.querySelectorAll("button")).toHaveLength(2);

	unmount(container);
	container.remove();
});

test("idle: the component hydrates when the browser is idle", async () => {
	const idle: (() => void)[] = [];
	vi.stubGlobal("requestIdleCallback", (callback: () => void) => idle.push(callback));
	const clientChild = await importComponent(childPath, childSource, "client");
	const clientComponent = await importComponent(parentPath, source, "client");
	const { container } = await serverPage("idle");

	const Child = lazy(async () => ({ default: clientChild }), { hydrate: "idle" });
	await Child.preload();
	hydrate(container, clientComponent, { Child });
	await settle();

	// Already loaded, but it still waits
	const [one] = container.querySelectorAll("button");
	one.click();
	expect(text(container)).toBe("before One 0 Two 0 after");
	expect(idle).toHaveLength(2);

	for (const callback of idle) callback();
	await settle();
	one.click();
	expect(text(container)).toBe("before One 1 Two 0 after");
	expect(container.querySelectorAll("button")).toHaveLength(2);

	unmount(container);
	container.remove();
});

test("a component rendered on the client doesn't wait", async () => {
	vi.stubGlobal("IntersectionObserver", FakeObserver);
	const clientChild = await importComponent(childPath, childSource, "client");
	const clientComponent = await importComponent(parentPath, source, "client");

	const Child = lazy(async () => ({ default: clientChild }), { hydrate: "visible" });
	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, clientComponent, { Child });
	await settle();

	expect(text(container)).toBe("before One 0 Two 0 after");
	expect(FakeObserver.instances).toHaveLength(0);
	unmount(container);
	container.remove();
});

test("the server doesn't preload a component that hydrates later", async () => {
	expect((await serverPage()).head).toContain("<!--t-lazy:src/DeferredChild.torp-->");
	expect((await serverPage("visible")).head).not.toContain("t-lazy");
	expect((await serverPage("idle")).head).not.toContain("t-lazy");
	document.body.innerHTML = "";
});
