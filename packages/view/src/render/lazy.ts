import type Component from "../types/Component";
import type LazyComponent from "../types/LazyComponent";
import type SlotRender from "../types/SlotRender";
import $async from "../watch/$async";
import $watch from "../watch/$watch";
import { AwaitSuspend } from "./AwaitSuspend";
import addFragment from "./addFragment";
import context from "./context";
import getFragment from "./getFragment";
import newRegion from "./newRegion";
import nodeAnchor from "./nodeAnchor";
import nodeRoot from "./nodeRoot";
import popRegion from "./popRegion";
import runControl from "./runControl";
import runControlBranch, { clearServerBranch } from "./runControlBranch";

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
 * hasn't loaded when the page hydrates, the server's HTML stays until it
 * has, and is then replaced with the client's render.
 *
 * @param loader A function that imports the component's module (whose
 *   default export is the component) or returns the component
 */
export default function lazy<P = any>(
	loader: () => Promise<{ default: Component<P> } | Component<P>>,
): LazyComponent<P> {
	let loaded: Component<P> | null = null;
	let loading: Promise<Component<P>> | null = null;

	function load(): Promise<Component<P>> {
		if (loading === null) {
			loading = loader().then(
				(module) => {
					loaded = typeof module === "function" ? module : module.default;
					status.loaded = true;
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

	// Changed when the component loads, for renders that wait for it without
	// suspending (i.e. while hydrating)
	const status = $watch({ loaded: false });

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
		let serverFirst: ChildNode | null = null;
		runControl(region, anchor, (before) => {
			let render: Component<P> | null = loaded;
			if (render === null) {
				if (context.hydrationNode !== null) {
					// Leave the server's HTML in place until the component has
					// loaded, rather than suspending (which would replace it with
					// the `with` branch)
					serverFirst = context.hydrationNode;
					void status.loaded;
					void load();
					return;
				}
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

			if (serverFirst !== null) {
				// The server's HTML that was left in place while loading
				clearServerBranch(region, serverFirst, anchor);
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
		});

		addFragment(fragment, $parent, $anchor, anchor, root);
	} as LazyComponent<P>;

	component.preload = load;

	return component;
}
