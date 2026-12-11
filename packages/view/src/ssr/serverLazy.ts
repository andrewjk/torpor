import type LazyOptions from "../types/LazyOptions";
import type ServerComponent from "../types/ServerComponent";
import type ServerSlotRender from "../types/ServerSlotRender";
import { SERVER_ASYNC_TIMEOUT } from "./$serverAsync";
import { currentServerAwait, type ServerPromiseEntry, withServerAwait } from "./serverAwaitState";

/** Set on server components by @torpor/vite, to their source path */
const SOURCE: unique symbol = Symbol.for("torp.Source");

/** The key of a lazy component's read in an `@await` boundary */
const LAZY_KEY = "lazy component";

/**
 * Set in the root context by @torpor/build when it renders a page that's
 * rendered on the server only, whose `lazy` components are islands
 */
const ISLANDS: unique symbol = Symbol.for("torp.Islands");

type LazyServerComponent<P> = ServerComponent<P> & {
	preload: () => Promise<ServerComponent<P>>;
};

/**
 * The server's `lazy`: loads the component and renders it in full, with the
 * same markers as `@if (loaded) { <Component /> }`, which the client's
 * `lazy` hydrates.
 *
 * Its head includes a `<!--t-lazy:...-->` comment with the component's
 * source path (from @torpor/vite's server build), which @torpor/build
 * replaces with links that preload the component's client chunk, so it's
 * usually loaded by the time the page hydrates. A component that hydrates
 * later (`hydrate: "idle"` or `"visible"`) isn't preloaded: its code is
 * only loaded when it's needed.
 *
 * Inside an `@await`, loading it counts as a server read (like a
 * `source: "server"` `$async`), so the boundary renders its content rather
 * than its `with` branch. It adds no value to the boundary's payload: the
 * client's `lazy` hydrates the content without one.
 */
export default function lazy<P = any>(
	loader: () => Promise<{ default: ServerComponent<P> } | ServerComponent<P>>,
	options?: LazyOptions,
): LazyServerComponent<P> {
	const preload = (options?.hydrate ?? "load") === "load";
	let loading: Promise<ServerComponent<P>> | null = null;

	function load(): Promise<ServerComponent<P>> {
		if (loading === null) {
			loading = loader().then(
				(module) => (typeof module === "function" ? module : module.default),
				(error: unknown) => {
					loading = null;
					throw error;
				},
			);
		}
		return loading;
	}

	const component = async function Lazy(
		$props?: P,
		$context?: Record<PropertyKey, any>,
		$slots?: Record<string, ServerSlotRender>,
	): Promise<{ body: string; head: string }> {
		// The boundary this renders in, read before anything is awaited (when
		// another render may have become the current one)
		const boundary = currentServerAwait();
		if (boundary !== null && !boundary.isRoot && boundary.phase === "collect") {
			const exists = boundary.promises.some(
				(entry) => entry.owner === component && entry.key === LAZY_KEY,
			);
			if (!exists) {
				const entry: ServerPromiseEntry = {
					owner: component,
					key: LAZY_KEY,
					promise: load(),
					timeout: SERVER_ASYNC_TIMEOUT,
				};
				entry.promise.then(
					(value) => {
						entry.result = { ok: true, value };
					},
					(error) => {
						entry.result = { ok: false, error };
					},
				);
				boundary.promises.push(entry);
			}
		}

		const render = await load();
		const source: string | undefined = (render as any)[SOURCE];

		if ($context?.[ISLANDS] === true && source !== undefined) {
			// In a page that the browser doesn't hydrate, the component is an
			// island, which the browser hydrates on its own. Its lazy
			// components are part of it, not islands of their own
			if ($slots !== undefined && Object.keys($slots).length > 0) {
				throw new Error(
					`The island ${source} can't be given slot content: an island in a page rendered on the server is hydrated with only its props`,
				);
			}
			const islandContext = Object.assign({}, $context, { [ISLANDS]: false });
			const result = await withServerAwait(boundary, () => render($props, islandContext, $slots));
			return {
				body: `<!--t-island:${islandData(source, options?.hydrate ?? "load", $props)}-->${result.body}<!--/t-island-->`,
				head: (preload ? `<!--t-lazy:${source}-->` : "") + result.head,
			};
		}

		const result = await withServerAwait(boundary, () => render($props, $context, $slots));
		return {
			body: `<![><!^0><![>${result.body}<!]><!><!]><!>`,
			head: (preload && source !== undefined ? `<!--t-lazy:${source}-->` : "") + result.head,
		};
	} as LazyServerComponent<P>;

	component.preload = load;

	return component;
}

/**
 * An island's module, when to hydrate it and its props, as JSON for its start
 * comment. The module comes first, as @torpor/build replaces it with the
 * module's client chunk. Angle brackets (which can only be in strings) are
 * escaped, so the comment can't be closed early.
 */
function islandData(source: string, hydrate: string, props: unknown): string {
	const json = JSON.stringify({ module: source, hydrate, props: props ?? {} }, (key, value) => {
		if (typeof value === "function") {
			throw new Error(
				`The island ${source} can't be given a function (in its \`${key}\` prop): an island in a page rendered on the server is hydrated with its props as JSON`,
			);
		}
		return value;
	});
	return json.replaceAll("<", "\\u003C").replaceAll(">", "\\u003E");
}
