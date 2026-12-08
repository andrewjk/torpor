import type ServerComponent from "../types/ServerComponent";
import type ServerSlotRender from "../types/ServerSlotRender";

/** Set on server components by @torpor/unplugin, to their source path */
const SOURCE: unique symbol = Symbol.for("torp.source");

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
 * usually loaded by the time the page hydrates.
 */
export default function lazy<P = any>(
	loader: () => Promise<{ default: ServerComponent<P> } | ServerComponent<P>>,
): LazyServerComponent<P> {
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
		const render = await load();
		const result = await render($props, $context, $slots);
		const source: string | undefined = (render as any)[SOURCE];
		return {
			body: `<![><!^0><![>${result.body}<!]><!><!]><!>`,
			head: (source !== undefined ? `<!--t-lazy:${source}-->` : "") + result.head,
		};
	} as LazyServerComponent<P>;

	component.preload = load;

	return component;
}
