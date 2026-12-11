import { type Component, hydrateBetween, serverHtml } from "@torpor/view";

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
 * rendered, which the server puts between `<!--t-island:{...}-->` and
 * `<!--/t-island-->` comments, with their client module and props. Each
 * loads and hydrates on its own, when its `hydrate` option says to.
 *
 * @returns A function that unmounts the islands
 */
export function mountIslands(nodes: ChildNode[], context: Record<PropertyKey, any>): () => void {
	const islands = findIslands(nodes);
	if (islands.length === 0) return () => {};

	let stopped = false;
	const disposes: (() => void)[] = [];
	const cancels: (() => void)[] = [];
	for (const island of islands) {
		const start = () => {
			if (stopped) return;
			import(/* @vite-ignore */ island.module)
				.then((module: { default: Component }) => {
					if (stopped || !island.start.isConnected) return;
					disposes.push(
						hydrateBetween(island.start, island.end, module.default, island.props, context),
					);
				})
				.catch((error: unknown) =>
					console.error(`The island ${island.module} failed to load or hydrate`, error),
				);
		};
		cancels.push(waitToHydrate(island, start));
	}

	return () => {
		stopped = true;
		for (const cancel of cancels) cancel();
		for (const dispose of disposes) dispose();
	};
}

interface Island {
	start: Comment;
	end: Comment;
	module: string;
	hydrate: string;
	props: Record<string, any>;
}

const ISLAND_START = "t-island:";
const ISLAND_END = "/t-island";

/** Finds the islands in some nodes, by their start and end comments. */
function findIslands(nodes: ChildNode[]): Island[] {
	const islands: Island[] = [];
	const check = (node: Node) => {
		if (!(node instanceof Comment) || !node.data.startsWith(ISLAND_START)) return;
		let end = node.nextSibling;
		while (end !== null && !(end instanceof Comment && end.data === ISLAND_END)) {
			end = end.nextSibling;
		}
		if (end === null) return;
		const data = JSON.parse(node.data.slice(ISLAND_START.length)) as Omit<Island, "start" | "end">;
		islands.push({ start: node, end: end as Comment, ...data });
	};
	for (const node of nodes) {
		check(node);
		if (node instanceof Element) {
			const walker = document.createTreeWalker(node, NodeFilter.SHOW_COMMENT);
			while (walker.nextNode() !== null) check(walker.currentNode);
		}
	}
	return islands;
}

/**
 * Calls `start` when an island should hydrate (by its `hydrate` option): now,
 * when the browser is idle, or when one of its elements is scrolled into view.
 *
 * @returns A function that cancels the wait
 */
function waitToHydrate(island: Island, start: () => void): () => void {
	if (island.hydrate === "idle") {
		if (typeof requestIdleCallback === "function") {
			const handle = requestIdleCallback(start);
			return () => cancelIdleCallback(handle);
		}
		const handle = setTimeout(start, 1);
		return () => clearTimeout(handle);
	}
	if (island.hydrate === "visible" && typeof IntersectionObserver === "function") {
		const targets: Element[] = [];
		for (let node = island.start.nextSibling; node !== island.end; node = node!.nextSibling) {
			if (node instanceof Element) targets.push(node);
		}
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
