import { type Component, hydrate, serverHtml, unmount } from "@torpor/view";

/**
 * The component that shows a page rendered on the server only: its HTML from
 * the server, with its islands hydrated once it's on the page (and unmounted
 * when it's removed).
 *
 * @param html The page's HTML, when navigating to it (when hydrating, the
 *   server's HTML is already on the page)
 * @param context The root context, which the islands are hydrated with
 * @param title The page's title, when navigating to it, which is set once
 *   it's on the page (after the previous page's head elements are removed)
 */
export function serverPageComponent(
	html: string,
	context: Record<PropertyKey, any>,
	title?: string,
): Component {
	return serverHtml(html, (nodes) => {
		if (title !== undefined) document.title = title;
		return mountIslands(nodes, context);
	});
}

/**
 * Adds a server page's head elements to the document, when navigating to it:
 * its stylesheets and styles (each once). Waits for new stylesheets to load
 * (for a while), so its HTML isn't shown unstyled.
 *
 * @returns The page's title, if it has one
 */
export async function addPageHead(head: string | undefined): Promise<string | undefined> {
	if (!head) return;
	let title: string | undefined;
	const template = document.createElement("template");
	template.innerHTML = head;
	const loading: Promise<unknown>[] = [];
	for (const element of Array.from(template.content.children)) {
		if (element instanceof HTMLTitleElement) {
			title ??= element.textContent ?? "";
		} else if (element instanceof HTMLLinkElement) {
			const href = element.getAttribute("href");
			const rel = element.rel;
			if (href === null || (rel !== "stylesheet" && rel !== "modulepreload")) continue;
			if (document.head.querySelector(`link[rel="${rel}"][href="${CSS.escape(href)}"]`)) {
				continue;
			}
			if (rel === "stylesheet") {
				loading.push(
					new Promise((resolve) => {
						element.addEventListener("load", resolve, { once: true });
						element.addEventListener("error", resolve, { once: true });
					}),
				);
			}
			document.head.appendChild(element);
		} else if (element instanceof HTMLStyleElement) {
			if (element.id && document.getElementById(element.id)) continue;
			document.head.appendChild(element);
		}
	}
	if (loading.length > 0) {
		await Promise.race([
			Promise.all(loading),
			new Promise((resolve) => setTimeout(resolve, STYLESHEET_WAIT)),
		]);
	}
	return title;
}

/** How long to wait for a server page's new stylesheets, in milliseconds. */
const STYLESHEET_WAIT = 3000;

/**
 * Hydrates the islands in a server page's nodes: the `lazy` components it
 * rendered, which the server wraps in `<t-island>` elements with their client
 * module and props. Each loads and hydrates on its own, when its `hydrate`
 * option says to.
 *
 * @returns A function that unmounts the islands
 */
export function mountIslands(nodes: ChildNode[], context: Record<PropertyKey, any>): () => void {
	const islands: HTMLElement[] = [];
	for (const node of nodes) {
		if (!(node instanceof Element)) continue;
		if (node.localName === "t-island") islands.push(node as HTMLElement);
		islands.push(...Array.from(node.querySelectorAll<HTMLElement>("t-island")));
	}
	if (islands.length === 0) return () => {};

	let stopped = false;
	const hydrated: HTMLElement[] = [];
	const cancels: (() => void)[] = [];
	for (const island of islands) {
		const start = () => {
			if (stopped) return;
			import(/* @vite-ignore */ island.dataset.module!).then(
				(module: { default: Component }) => {
					if (stopped || !island.isConnected) return;
					const props = JSON.parse(island.dataset.props || "{}");
					hydrate(island, module.default, props, undefined, context);
					hydrated.push(island);
				},
				(error: unknown) =>
					console.error(`The island ${island.dataset.module} failed to load`, error),
			);
		};
		cancels.push(waitToHydrate(island, start));
	}

	return () => {
		stopped = true;
		for (const cancel of cancels) cancel();
		for (const island of hydrated) unmount(island);
	};
}

/**
 * Calls `start` when an island should hydrate (by its `data-hydrate`): now,
 * when the browser is idle, or when it's scrolled into view.
 *
 * @returns A function that cancels the wait
 */
function waitToHydrate(island: HTMLElement, start: () => void): () => void {
	const when = island.dataset.hydrate;
	if (when === "idle") {
		if (typeof requestIdleCallback === "function") {
			const handle = requestIdleCallback(start);
			return () => cancelIdleCallback(handle);
		}
		const handle = setTimeout(start, 1);
		return () => clearTimeout(handle);
	}
	if (when === "visible" && typeof IntersectionObserver === "function") {
		// The island element is `display: contents`, with no box of its own,
		// so watch what's inside it
		const targets = Array.from(island.children);
		if (targets.length > 0) {
			const observer = new IntersectionObserver((entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					observer.disconnect();
					start();
				}
			});
			for (const target of targets) observer.observe(target);
			return () => observer.disconnect();
		}
	}
	start();
	return () => {};
}
