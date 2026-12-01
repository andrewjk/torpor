import context from "./context";
import isCommentNode from "./isCommentNode";

/** The prefix of the comment the server writes for each `$id()` call. */
export const ID_COMMENT_PREFIX = "t-id:";

let clientCount = 0;

/**
 * Returns an id that's unique on the page and the same on the server and the
 * client, for `id`/`for`/`aria-*` attributes. Call it while a component sets
 * up (not later, in an effect or an event handler).
 *
 * The server writes each id into a comment at the start of the component's
 * HTML, which hydration reads back and removes; a component mounted on the
 * client counts its own.
 */
export default function $id(): string {
	const node = context.hydrationNode;
	if (node !== null && isCommentNode(node) && node.data.startsWith(ID_COMMENT_PREFIX)) {
		context.hydrationNode = node.nextSibling;
		node.remove();
		return node.data.substring(ID_COMMENT_PREFIX.length);
	}
	return `t-c${clientCount++}`;
}
