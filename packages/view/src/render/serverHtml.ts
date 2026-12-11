import type Component from "../types/Component";
import $onmount from "../watch/$onmount";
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
 * Called with the nodes a `serverHtml` component shows, once they're on the
 * page. May return a function that's called when they're removed.
 */
export type ServerHtmlMounted = (nodes: ChildNode[]) => (() => void) | void;

/**
 * Makes a component that shows HTML rendered by the server, without any code
 * of its own: its elements aren't hydrated, and have no events or effects.
 *
 * Rendered in the browser, it adds the HTML to the page. Hydrated, it keeps
 * the server's nodes as they are, which the server wraps in the same markers
 * as an `@if` block's first branch (`<![><!^0>` and `<!]><!>`).
 *
 * @param html The HTML to show, when rendering in the browser
 * @param mounted Called with the nodes once they're on the page
 */
export default function serverHtml(html: string, mounted?: ServerHtmlMounted): Component {
	return function ServerHtml(
		_$props: unknown,
		_$context: Record<PropertyKey, any> | undefined,
		_$slots: unknown,
		$parent: ParentNode,
		$anchor: Node | null,
	): void {
		// This has the same shape as `@if (true) { ...html... }`
		const fragments: DocumentFragment[] = [];
		const fragment = getFragment($parent.ownerDocument!, fragments, 0, `<!>`);
		const root = nodeRoot(fragment);
		const anchor = nodeAnchor(root) as HTMLElement;

		const region = newRegion();
		let index = -1;
		runControl(region, anchor, (before) => {
			const oldRegion = runControlBranch(region, index, 0);
			if (oldRegion === null) return;
			index = 0;

			const nodes: ChildNode[] = [];
			if (context.hydrationNode !== null) {
				// Keep the server's nodes, which run up to the block's anchor
				let node: ChildNode | null = context.hydrationNode;
				while (node !== null && node !== anchor) {
					nodes.push(node);
					node = node.nextSibling;
				}
				const active = context.activeRegion;
				active.startNode = nodes[0] ?? null;
				active.endNode = nodes.at(-1) ?? null;
			} else {
				const template = $parent.ownerDocument!.createElement("template");
				template.innerHTML = html;
				const content = template.content;
				nodes.push(...content.childNodes);
				addFragment(content, fragment, before);
			}

			if (mounted !== undefined) {
				$onmount(() => mounted(nodes));
			}

			popRegion(oldRegion);
		});

		addFragment(fragment, $parent, $anchor, anchor, root);
	} as Component;
}
