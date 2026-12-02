import type SlotRender from "../types/SlotRender";
import $onmount from "../watch/$onmount";
import $run from "../watch/$run";
import context from "./context";
import newRegion from "./newRegion";
import popRegion from "./popRegion";
import pushRegion from "./pushRegion";

/**
 * Renders `<@portal to={…}>` (compiled as a component call to `t_portal`):
 * its content renders into another element, `to` (an element or a selector,
 * `document.body` by default), read when the portal mounts. The content stays
 * in the component's region tree, so it gets the component's `$context`, and
 * is removed when the portal's region is cleared. Nothing renders in place.
 *
 * The server renders nothing for a portal, so when hydrating, its content is
 * created fresh, and appears once the page has hydrated.
 */
export default function portal(
	$props: { to?: Element | DocumentFragment | string | null },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	_$anchor?: Node | null,
): void {
	const doc = ($parent as Node).ownerDocument!;

	// The content renders into a holder first, bounded by comments, which
	// moves into the target as the portal mounts
	const holder = doc.createDocumentFragment();
	const start = doc.createComment("");
	const end = doc.createComment("");
	holder.append(start, end);

	// A region of its own, so the content's nodes don't become the bounds of
	// the region around the portal (which are in place, not in the target)
	const oldRegion = pushRegion(newRegion(), true);

	// Remove the content from the target when the region is cleared: an
	// ancestor's clear only removes the nodes in its own place
	$run(() => () => {
		if (start.parentNode !== null && start.parentNode !== holder) {
			let node: ChildNode | null = start;
			while (node !== null) {
				const next: ChildNode | null = node === end ? null : node.nextSibling;
				node.remove();
				node = next;
			}
		}
	});

	// Registered before the content renders, so the content is in the target
	// by the time its own mount callbacks run
	$onmount(() => {
		const to = $props.to;
		const target = typeof to === "string" ? doc.querySelector(to) : (to ?? doc.body);
		if (target === null) {
			throw new Error(`<@portal> target not found: ${String(to)}`);
		}
		target.appendChild(holder);
	});

	// The server rendered nothing for the content, so it isn't hydrated
	const hydrationNode = context.hydrationNode;
	context.hydrationNode = null;
	$slots?.["_"]?.({}, $context, holder, end);
	context.hydrationNode = hydrationNode;

	popRegion(oldRegion);
}
