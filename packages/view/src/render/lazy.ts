import type Component from "../types/Component";
import type LazyComponent from "../types/LazyComponent";
import type LazyOptions from "../types/LazyOptions";
import type SlotRender from "../types/SlotRender";
import $async from "../watch/$async";
import $watch from "../watch/$watch";
import flushMountEffects from "../watch/flushMountEffects";
import { AwaitSuspend } from "./AwaitSuspend";
import addFragment from "./addFragment";
import context from "./context";
import getFragment from "./getFragment";
import newRegion from "./newRegion";
import nodeAnchor from "./nodeAnchor";
import nodeRoot from "./nodeRoot";
import popRegion from "./popRegion";
import runControl from "./runControl";
import runControlBranch from "./runControlBranch";

/**
 * Makes a component that loads its code the first time it renders, so that
 * the code can be split into a chunk of its own:
 *
 * ```ts
 * const Chart = lazy(() => import("./Chart.torp"));
 * ```
 *
 * While it loads, it suspends the `@await` around it, which shows its `with`
 * branch; with no `@await`, it renders nothing until it has loaded. Once it
 * has loaded, it renders straight away. A failed load is thrown to the
 * `@try` around it, and the next render tries again.
 *
 * On the server the component is loaded and rendered in full. If its code
 * hasn't loaded when the page hydrates, the server's HTML stays as it is
 * until it has, and is hydrated then.
 *
 * Hydration can wait longer, until the browser is idle or the component is
 * scrolled into view, so that the page's interactive parts aren't held up by
 * the ones further down (each instance waits for itself):
 *
 * ```ts
 * const Comments = lazy(() => import("./Comments.torp"), { hydrate: "visible" });
 * ```
 *
 * @param loader A function that imports the component's module (whose
 *   default export is the component) or returns the component
 * @param options When to hydrate the component's server HTML
 */
export default function lazy<P = any>(
	loader: () => Promise<{ default: Component<P> } | Component<P>>,
	options?: LazyOptions,
): LazyComponent<P> {
	const when = options?.hydrate ?? "load";
	let loaded: Component<P> | null = null;
	let loading: Promise<Component<P>> | null = null;

	function load(): Promise<Component<P>> {
		if (loading === null) {
			loading = loader().then(
				(module) => {
					loaded = typeof module === "function" ? module : module.default;
					status.version++;
					return loaded;
				},
				(error: unknown) => {
					// Let the next load try again
					loading = null;
					throw error;
				},
			);
		}
		return loading;
	}

	// Changed when the component loads or fails to, for renders that wait for
	// it without suspending (i.e. while hydrating)
	const status = $watch({ version: 0 });

	// Read by renders that wait for the component, to suspend the `@await`
	// around them. Made afresh after a render has thrown a failed load, so the
	// next render loads again
	let state = newState();
	let failed = false;
	function newState() {
		return $watch({
			get component(): Component<P> {
				return $async(load);
			},
		});
	}

	const component = function Lazy(
		$props: P,
		$context: Record<PropertyKey, any> | undefined,
		$slots: Record<string, SlotRender> | undefined,
		$parent: ParentNode,
		$anchor: Node | null,
	): void {
		if (failed) {
			failed = false;
			state = newState();
		}

		// This has the same shape as `@if (loaded) { <Component /> }`, as
		// rendered by the server
		const fragments: DocumentFragment[] = [];
		const fragment = getFragment($parent.ownerDocument!, fragments, 0, `<!>`);
		const root = nodeRoot(fragment);
		const anchor = nodeAnchor(root) as HTMLElement;

		const region = newRegion();
		let index = -1;
		// Whether this instance's hydration trigger has fired
		const instance = $watch({ ready: when === "load" });
		let waiting = false;
		let serverFirst: ChildNode | null = null;
		let serverError: { error: unknown } | null = null;
		runControl(region, anchor, (before) => {
			if (serverError !== null) {
				// The component's code failed to load while its server HTML was
				// waiting to be hydrated
				const error = serverError.error;
				serverError = null;
				serverFirst = null;
				failed = true;
				throw error;
			}

			let render: Component<P> | null = loaded;
			if (
				(context.hydrationNode !== null || serverFirst !== null) &&
				(render === null || !instance.ready)
			) {
				// Leave the server's HTML in place until the component has
				// loaded (and its hydration trigger has fired), and hydrate it
				// then, rather than suspending (which would replace it with the
				// `with` branch)
				if (context.hydrationNode !== null) serverFirst = context.hydrationNode;
				void status.version;
				void instance.ready;
				if (!waiting) {
					waiting = true;
					const start = () => {
						instance.ready = true;
						load().catch((error: unknown) => {
							serverError = { error };
							status.version++;
						});
					};
					if (when === "load") start();
					else waitToHydrate(when, serverFirst!, anchor, start);
				}
				return;
			}
			if (render === null) {
				try {
					render = state.component ?? null;
				} catch (error) {
					if (!(error instanceof AwaitSuspend)) failed = true;
					throw error;
				}
				if (render === null) {
					const oldRegion = runControlBranch(region, index, 1);
					if (oldRegion === null) return;
					popRegion(oldRegion);
					index = 1;
					return;
				}
			}

			// Hydrate the server's HTML that was left in place while loading
			const hydrating = serverFirst !== null;
			if (hydrating) {
				context.hydrationNode = serverFirst;
				serverFirst = null;
			}

			const oldRegion = runControlBranch(region, index, 0);
			if (oldRegion === null) return;
			const branchFragment = getFragment($parent.ownerDocument!, fragments, 1, `<!>`);
			const branchRoot = nodeRoot(branchFragment);
			const branchAnchor = nodeAnchor(branchRoot) as HTMLElement;
			render($props, $context, $slots, branchFragment, branchAnchor);
			addFragment(branchFragment, fragment, before, branchAnchor, branchRoot);
			popRegion(oldRegion);
			index = 0;

			if (hydrating) {
				context.hydrationNode = null;
				flushMountEffects();
			}
		});

		addFragment(fragment, $parent, $anchor, anchor, root);
	} as LazyComponent<P>;

	component.preload = load;

	return component;
}

/**
 * Calls `start` when the browser is idle, or when any of the server's
 * elements for a component (from `first` up to the `end` marker) scrolls into
 * view. A component with no elements to watch starts straight away.
 */
function waitToHydrate(
	when: "idle" | "visible",
	first: ChildNode,
	end: Node,
	start: () => void,
): void {
	if (when === "idle") {
		if (typeof requestIdleCallback === "function") {
			requestIdleCallback(start);
		} else {
			setTimeout(start, 200);
		}
		return;
	}

	const elements: Element[] = [];
	for (let node: ChildNode | null = first; node !== null && node !== end; node = node.nextSibling) {
		if (node.nodeType === 1) elements.push(node as Element);
	}
	if (elements.length === 0 || typeof IntersectionObserver !== "function") {
		start();
		return;
	}
	const observer = new IntersectionObserver((entries) => {
		if (entries.some((entry) => entry.isIntersecting)) {
			observer.disconnect();
			start();
		}
	});
	for (const element of elements) observer.observe(element);
}
