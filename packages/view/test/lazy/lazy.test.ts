import path from "node:path";
import { expect, test } from "vite-plus/test";
import hydrate from "../../src/render/hydrate";
import lazy from "../../src/render/lazy";
import mount from "../../src/render/mount";
import unmount from "../../src/render/unmount";
import serverLazy from "../../src/ssr/serverLazy";
import $watch from "../../src/watch/$watch";
import importComponent from "../importComponent";

// The names of the lazy components that have mounted
const mounted: string[] = [];
(globalThis as any).mounted = mounted;

// The component that's loaded lazily
const childSource = `
export default function LazyChild($props: { name: string }) {
	let $state = $watch({ count: 0 });
	$onmount(() => {
		(globalThis as any).mounted.push($props.name);
	});
	@render {
		<button onclick={() => $state.count++}>{$props.name} {$state.count}</button>
		@if ($state.count > 0) {
			<span>clicked</span>
		}
	}
}
`;

// Renders the lazy component inside an @await, with a @try around it
const source = `
export default function Lazy($props: any) {
	@render {
		<p>before</p>
		@try {
			@await {
				<@component self={$props.Child} name={$props.name} />
			} with {
				<p>loading</p>
			}
		} @catch (ex) {
			<p>failed: {ex.message}</p>
		}
		<p>after</p>
	}
}
`;

// Renders the lazy component without an @await (but with a @try)
const bareSource = `
export default function LazyBare($props: any) {
	@render {
		<p>before</p>
		@try {
			<@component self={$props.Child} name={$props.name} />
		} @catch (ex) {
			<p>failed: {ex.message}</p>
		}
		<p>after</p>
	}
}
`;

const barePath = path.join(import.meta.dirname, "lazy-bare.test.ts");

function loadChild(env: "client" | "server") {
	return importComponent(path.join(import.meta.dirname, "lazy-child.test.ts"), childSource, env);
}

/** A loader that resolves (or fails) when the test says so */
function controlledLoader<T>(component: T) {
	let resolve!: () => void;
	let reject!: (error: Error) => void;
	let calls = 0;
	const loader = () => {
		calls++;
		return new Promise<{ default: T }>((res, rej) => {
			resolve = () => res({ default: component });
			reject = rej;
		});
	};
	return {
		loader,
		resolve: () => resolve(),
		reject: (error: Error) => reject(error),
		get calls() {
			return calls;
		},
	};
}

async function settle() {
	for (let i = 0; i < 5; i++) await Promise.resolve();
	await new Promise((r) => setTimeout(r, 0));
}

function text(container: HTMLElement) {
	return container.textContent!.replace(/\s+/g, " ").trim();
}

test("shows the @await fallback while loading, then the component", async () => {
	const Child = await loadChild("client");
	const control = controlledLoader(Child);
	const Lazy = lazy(control.loader);
	const component = await importComponent(import.meta.filename, source, "client");

	const container = document.createElement("div");
	document.body.appendChild(container);
	const props = $watch({ Child: Lazy, name: "Hi" });
	mount(container, component, props);
	expect(text(container)).toBe("before loading after");

	control.resolve();
	await settle();
	expect(text(container)).toBe("before Hi 0 after");

	// Props pass through and the component works
	props.name = "Bye";
	container.querySelector("button")!.click();
	expect(text(container)).toBe("before Bye 1 clicked after");

	// Once loaded, it renders straight away
	unmount(container);
	mount(container, component, { Child: Lazy, name: "Again" });
	expect(text(container)).toBe("before Again 0 after");
	expect(control.calls).toBe(1);
	unmount(container);
	container.remove();
});

test("renders nothing until loaded without an @await", async () => {
	const Child = await loadChild("client");
	const control = controlledLoader(Child);
	const Lazy = lazy(control.loader);
	const component = await importComponent(barePath, bareSource, "client");

	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, component, { Child: Lazy, name: "Hi" });
	expect(text(container)).toBe("before after");

	control.resolve();
	await settle();
	expect(text(container)).toBe("before Hi 0 after");
	unmount(container);
	container.remove();
});

test("preload loads it before it renders", async () => {
	const Child = await loadChild("client");
	const control = controlledLoader(Child);
	const Lazy = lazy(control.loader);
	const component = await importComponent(import.meta.filename, source, "client");

	const preloaded = Lazy.preload();
	expect(Lazy.preload()).toBe(preloaded);
	control.resolve();
	expect(await preloaded).toBe(Child);

	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, component, { Child: Lazy, name: "Hi" });
	expect(text(container)).toBe("before Hi 0 after");
	expect(control.calls).toBe(1);
	unmount(container);
	container.remove();
});

test("a failed load goes to @catch, and the next render tries again", async () => {
	const Child = await loadChild("client");
	const control = controlledLoader(Child);
	const Lazy = lazy(control.loader);
	const component = await importComponent(import.meta.filename, source, "client");

	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, component, { Child: Lazy, name: "Hi" });
	control.reject(new Error("offline"));
	await settle();
	expect(text(container)).toBe("before failed: offline after");

	unmount(container);
	mount(container, component, { Child: Lazy, name: "Hi" });
	expect(text(container)).toBe("before loading after");
	expect(control.calls).toBe(2);
	control.resolve();
	await settle();
	expect(text(container)).toBe("before Hi 0 after");
	unmount(container);
	container.remove();
});

test("hydrates the server's HTML when the component has loaded", async () => {
	const clientChild = await loadChild("client");
	const serverChild = await loadChild("server");
	const clientComponent = await importComponent(barePath, bareSource, "client");
	const serverComponent = await importComponent(barePath, bareSource, "server");

	const ServerLazy = serverLazy(async () => ({ default: serverChild }));
	const { body } = await serverComponent({ Child: ServerLazy, name: "Hi" });

	const container = document.createElement("div");
	container.innerHTML = body;
	document.body.appendChild(container);
	expect(text(container)).toBe("before Hi 0 after");
	const serverButton = container.querySelector("button");

	const ClientLazy = lazy(async () => ({ default: clientChild }));
	await ClientLazy.preload();
	hydrate(container, clientComponent, { Child: ClientLazy, name: "Hi" });

	// The server's button was adopted
	const button = container.querySelector("button")!;
	expect(button).toBe(serverButton);
	button.click();
	expect(text(container)).toBe("before Hi 1 clicked after");
	unmount(container);
	container.remove();
});

test("hydrates the server's HTML once loaded, if it wasn't at hydration", async () => {
	const clientChild = await loadChild("client");
	const serverChild = await loadChild("server");
	const clientComponent = await importComponent(barePath, bareSource, "client");
	const serverComponent = await importComponent(barePath, bareSource, "server");

	const ServerLazy = serverLazy(async () => ({ default: serverChild }));
	const { body } = await serverComponent({ Child: ServerLazy, name: "Late" });

	const container = document.createElement("div");
	container.innerHTML = body;
	document.body.appendChild(container);
	const serverButton = container.querySelector("button");
	const after = container.querySelector("p:last-child");

	const control = controlledLoader(clientChild);
	const props = $watch({ Child: lazy(control.loader), name: "Late" });
	hydrate(container, clientComponent, props);

	// No fallback: the server's HTML stays, and the rest of the page is hydrated
	expect(text(container)).toBe("before Late 0 after");
	expect(container.querySelector("p:last-child")).toBe(after);
	expect(control.calls).toBe(1);
	expect(mounted).not.toContain("Late");

	control.resolve();
	await settle();

	// The server's button was adopted, and works
	const button = container.querySelector("button")!;
	expect(button).toBe(serverButton);
	expect(container.querySelectorAll("button")).toHaveLength(1);
	expect(mounted.filter((name) => name === "Late")).toHaveLength(1);
	button.click();
	expect(text(container)).toBe("before Late 1 clicked after");
	props.name = "Later";
	expect(text(container)).toBe("before Later 1 clicked after");

	unmount(container);
	expect(container.childNodes).toHaveLength(0);
	container.remove();
});

test("a load that fails while the server's HTML waits goes to @catch", async () => {
	const clientChild = await loadChild("client");
	const serverChild = await loadChild("server");
	const clientComponent = await importComponent(barePath, bareSource, "client");
	const serverComponent = await importComponent(barePath, bareSource, "server");

	const ServerLazy = serverLazy(async () => ({ default: serverChild }));
	const { body } = await serverComponent({ Child: ServerLazy, name: "Hi" });

	const container = document.createElement("div");
	container.innerHTML = body;
	document.body.appendChild(container);

	const control = controlledLoader(clientChild);
	const ClientLazy = lazy(control.loader);
	hydrate(container, clientComponent, { Child: ClientLazy, name: "Hi" });
	control.reject(new Error("offline"));
	await settle();
	expect(text(container)).toBe("before failed: offline after");

	// The next render tries again
	unmount(container);
	mount(container, clientComponent, { Child: ClientLazy, name: "Hi" });
	expect(control.calls).toBe(2);
	control.resolve();
	await settle();
	expect(text(container)).toBe("before Hi 0 after");
	unmount(container);
	container.remove();
});

test("inside @await, the server renders it and the client hydrates it", async () => {
	const clientChild = await loadChild("client");
	const serverChild = await loadChild("server");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");

	// Loading it counts as a server read, so the boundary ships its content
	const ServerLazy = serverLazy(async () => ({ default: serverChild }));
	const { body } = await serverComponent({ Child: ServerLazy, name: "Hi" });
	expect(body).toContain("<!--t-await:[]-->");

	const container = document.createElement("div");
	container.innerHTML = body;
	document.body.appendChild(container);
	expect(text(container)).toBe("before Hi 0 after");
	const serverButton = container.querySelector("button");

	const ClientLazy = lazy(async () => ({ default: clientChild }));
	await ClientLazy.preload();
	hydrate(container, clientComponent, { Child: ClientLazy, name: "Hi" });

	const button = container.querySelector("button")!;
	expect(button).toBe(serverButton);
	button.click();
	expect(text(container)).toBe("before Hi 1 clicked after");
	unmount(container);
	container.remove();
});

test("inside @await, the server's HTML waits for the code without a fallback", async () => {
	const clientChild = await loadChild("client");
	const serverChild = await loadChild("server");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");

	const ServerLazy = serverLazy(async () => ({ default: serverChild }));
	const { body } = await serverComponent({ Child: ServerLazy, name: "Hi" });

	const container = document.createElement("div");
	container.innerHTML = body;
	document.body.appendChild(container);
	const serverButton = container.querySelector("button");

	const control = controlledLoader(clientChild);
	hydrate(container, clientComponent, { Child: lazy(control.loader), name: "Hi" });
	expect(text(container)).toBe("before Hi 0 after");

	control.resolve();
	await settle();
	const button = container.querySelector("button")!;
	expect(button).toBe(serverButton);
	button.click();
	expect(text(container)).toBe("before Hi 1 clicked after");
	unmount(container);
	container.remove();
});

const serverDataPath = path.join(import.meta.dirname, "lazy-server-data.test.ts");
const serverDataSource = `
export default function LazyServerData($props: any) {
	let $state = $watch({
		get greeting() {
			return $async(async () => "Hello", { source: "server" });
		},
	});
	@render {
		@await {
			<p>{$state.greeting}</p>
			<@component self={$props.Child} name={$props.name} />
		} with {
			<p>loading</p>
		}
	}
}
`;

test("inside @await, it works alongside server-sourced values", async () => {
	const clientChild = await loadChild("client");
	const serverChild = await loadChild("server");
	const clientComponent = await importComponent(serverDataPath, serverDataSource, "client");
	const serverComponent = await importComponent(serverDataPath, serverDataSource, "server");

	// Only the $async value is in the payload
	const { body } = await serverComponent({
		Child: serverLazy(async () => ({ default: serverChild })),
		name: "Hi",
	});
	expect(body).toContain('<!--t-await:["Hello"]-->');

	const container = document.createElement("div");
	container.innerHTML = body;
	document.body.appendChild(container);
	const serverButton = container.querySelector("button");

	const control = controlledLoader(clientChild);
	hydrate(container, clientComponent, { Child: lazy(control.loader), name: "Hi" });
	expect(text(container)).toBe("Hello Hi 0");

	control.resolve();
	await settle();
	expect(text(container)).toBe("Hello Hi 0");
	expect(container.querySelector("button")).toBe(serverButton);
	unmount(container);
	container.remove();
});

test("on the server, its head reports the component's source path", async () => {
	const serverChild = await loadChild("server");
	const serverComponent = await importComponent(barePath, bareSource, "server");

	// @torpor/unplugin tags server components with their source path
	const tagged = (...args: any[]) => serverChild(...args);
	(tagged as any)[Symbol.for("torp.source")] = "src/LazyChild.torp";
	const { head } = await serverComponent({
		Child: serverLazy(async () => tagged),
		name: "Hi",
	});
	expect(head).toContain("<!--t-lazy:src/LazyChild.torp-->");

	// Untagged components report nothing
	const untagged = await serverComponent({
		Child: serverLazy(async () => ({ default: serverChild })),
		name: "Hi",
	});
	expect(untagged.head).not.toContain("t-lazy");
});
