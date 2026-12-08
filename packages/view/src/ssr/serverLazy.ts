import type LazyOptions from "../types/LazyOptions";
import type ServerComponent from "../types/ServerComponent";
import type ServerSlotRender from "../types/ServerSlotRender";
import { SERVER_ASYNC_TIMEOUT } from "./$serverAsync";
import { currentServerAwait, type ServerPromiseEntry, withServerAwait } from "./serverAwaitState";

/** Set on server components by @torpor/unplugin, to their source path */
const SOURCE: unique symbol = Symbol.for("torp.source");

/** The key of a lazy component's read in an `@await` boundary */
const LAZY_KEY = "lazy component";

type LazyServerComponent<P> = ServerComponent<P> & {
	preload: () => Promise<ServerComponent<P>>;
};

/**
 * The server's `lazy`: loads the component and renders it in full, with the
 * same markers as `@if (loaded) { <Component /> }`, which the client's
 * `lazy` hydrates.
 *
 * Its head includes a `<!--t-lazy:...-->` comment with the component's
 * source path (from @torpor/unplugin's server build), which @torpor/build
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
		const result = await withServerAwait(boundary, () => render($props, $context, $slots));
		const source: string | undefined = (render as any)[SOURCE];
		return {
			body: `<![><!^0><![>${result.body}<!]><!><!]><!>`,
			head: (preload && source !== undefined ? `<!--t-lazy:${source}-->` : "") + result.head,
		};
	} as LazyServerComponent<P>;

	component.preload = load;

	return component;
}
