import type ControlNode from "../../types/nodes/ControlNode";
import type ElementNode from "../../types/nodes/ElementNode";
import type RootNode from "../../types/nodes/RootNode";
import isTextNode from "../../utils/isTextNode";

/**
 * Adds a parsed element to its parent. A fragment (`<>…</>`) is compiled away:
 * its children are added in its place, so that text can go straight into a
 * control block or a render without an element around it.
 */
export default function pushChild(
	parent: RootNode | ElementNode | ControlNode,
	child: ElementNode,
): void {
	if (child.type === "element" && child.tagName === "") {
		for (const node of child.children) {
			const previous = parent.children.at(-1);
			if (isTextNode(node) && previous && isTextNode(previous) && !previous.raw) {
				// Adjacent text would be one node in the DOM, so make it one node
				// here. Spans index into the content from `start`, so the merged
				// node keeps whichever start its spans need
				if (
					!previous.spans.length &&
					(parent.type === "root" || parent.type === "control") &&
					previous.content.trim() === ""
				) {
					// Space between elements in a block or a render isn't content
					parent.children[parent.children.length - 1] = node;
					continue;
				} else if (!node.spans.length) {
					previous.content += node.content;
					continue;
				} else if (!previous.spans.length && node.start !== undefined) {
					node.content = previous.content + node.content;
					node.start -= previous.content.length;
					parent.children[parent.children.length - 1] = node;
					continue;
				}
			}
			parent.children.push(node);
		}
	} else {
		parent.children.push(child);
	}
}
