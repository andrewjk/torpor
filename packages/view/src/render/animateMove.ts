import devContext from "../dev/devContext";
import type ListItem from "../types/ListItem";
import type MoveAnimation from "../types/MoveAnimation";
import type Region from "../types/Region";
import context from "./context";

/**
 * Animates an element from where it was to where it is when its keyed `@for`
 * item moves (the `transition-move` attribute): items that are reordered, or
 * that shift because others were added or removed, glide to their new places
 * instead of jumping.
 *
 * The element is measured before the list is reconciled and again after, and
 * then animated with a transform from its old position to its new one (the
 * "FLIP" technique). The transform is added to any the element already has.
 *
 * @param el The element to animate
 * @param options The Web Animations API options, or a duration in ms
 */
export default function animateMove(
	el: HTMLElement,
	options?: number | KeyframeAnimationOptions,
): void {
	const item = owningListItem(context.activeRegion);
	if (item === null) {
		if (devContext.enabled) {
			console.warn(
				"transition-move only animates elements in a keyed @for item; this element isn't in one.",
			);
		}
		return;
	}

	context.measureMoves ??= measureMoves;
	(item.moves ??= []).push({ el, options, animation: null });
}

/**
 * Finds the list item that a region is in: the region itself when an element
 * is part of the row, or the item an `@if`/component inside the row is nested
 * in.
 */
function owningListItem(region: Region | null): ListItem | null {
	while (region !== null) {
		if ("key" in region) return region as ListItem;
		let owner: Region | null = region.previousRegion;
		while (owner !== null && owner.depth >= region.depth) {
			owner = owner.previousRegion;
		}
		region = owner;
	}
	return null;
}

interface Measured {
	move: MoveAnimation;
	rect: DOMRect;
}

interface MeasuredItem {
	item: ListItem;
	moves: Measured[];
	/** The item's top-level elements, for taking it out of the layout if it leaves */
	roots: { el: HTMLElement; rect: DOMRect }[];
}

/**
 * Measures the elements of a list's items that animate moves, before the list
 * is reconciled, and returns a function that animates them to where they end
 * up, given the list's new items (or null when no item animates moves).
 *
 * Items that leave the list but stay to play an exit transition are taken out
 * of the layout where they were, so that the items after them move up while
 * they leave, rather than jumping once they're removed.
 *
 * Installed on `context.measureMoves` by `animateMove`, so that apps which
 * never use `transition-move` don't bundle it.
 */
function measureMoves(items: ListItem[]): ((newItems: ListItem[]) => void) | null {
	let measured: MeasuredItem[] | null = null;
	for (const item of items) {
		const moves = item.moves;
		if (moves === undefined) continue;
		const entry: MeasuredItem = { item, moves: [], roots: [] };
		for (let i = moves.length - 1; i >= 0; i--) {
			const move = moves[i]!;
			// An element whose @if branch was cleared is gone for good
			if (!move.el.isConnected) {
				moves.splice(i, 1);
				continue;
			}
			// Where it is now, mid-move if it was moving
			entry.moves.push({ move, rect: move.el.getBoundingClientRect() });
		}
		for (let node = item.startNode; node !== null; node = node.nextSibling) {
			if (node.nodeType === 1) {
				const el = node as HTMLElement;
				const rect = entry.moves.find((m) => m.move.el === el)?.rect;
				entry.roots.push({ el, rect: rect ?? el.getBoundingClientRect() });
			}
			if (node === item.endNode) break;
		}
		(measured ??= []).push(entry);
	}
	if (measured === null) return null;

	// Stop the moves that are running, so that the next start from where they
	// were measured
	for (const entry of measured) {
		for (const { move } of entry.moves) {
			move.animation?.cancel();
			move.animation = null;
		}
	}

	return (newItems) => {
		const staying = new Set(newItems);

		// First take the leaving items out of the layout, where they were
		let pinned: { el: HTMLElement; rect: DOMRect }[] | null = null;
		for (const entry of measured) {
			if (staying.has(entry.item)) continue;
			for (const root of entry.roots) {
				// Removed already, without an exit transition
				if (root.el.isConnected) {
					pin(root.el, root.rect);
					(pinned ??= []).push(root);
				}
			}
		}
		// Taking them out can move what they're positioned in (a centred
		// container shrinks), so put them back where they were on the page
		if (pinned !== null) {
			for (const { el, rect } of pinned) {
				const now = el.getBoundingClientRect();
				el.style.top = `${parseFloat(el.style.top) + rect.top - now.top}px`;
				el.style.left = `${parseFloat(el.style.left) + rect.left - now.left}px`;
			}
		}

		// Then move the items that stay from where they were to where they are
		for (const entry of measured) {
			if (!staying.has(entry.item)) continue;
			for (const { move, rect } of entry.moves) {
				const el = move.el;
				if (!el.isConnected) continue;
				const now = el.getBoundingClientRect();
				const dx = rect.left - now.left;
				const dy = rect.top - now.top;
				if (dx === 0 && dy === 0) continue;
				move.animation = el.animate(
					[{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
					Object.assign(
						{ duration: 300, easing: "ease-in-out", composite: "add" as CompositeOperation },
						typeof move.options === "number" ? { duration: move.options } : move.options,
					),
				);
			}
		}
	};
}

/**
 * Takes an element out of the layout, keeping it where (and the size) it was,
 * by positioning it absolutely in its offset parent
 */
function pin(el: HTMLElement, rect: DOMRect): void {
	const now = el.getBoundingClientRect();
	const style = getComputedStyle(el);
	const top = el.offsetTop - (parseFloat(style.marginTop) || 0) + (rect.top - now.top);
	const left = el.offsetLeft - (parseFloat(style.marginLeft) || 0) + (rect.left - now.left);
	el.style.position = "absolute";
	el.style.top = `${top}px`;
	el.style.left = `${left}px`;
	el.style.width = `${rect.width}px`;
	el.style.height = `${rect.height}px`;
	el.style.boxSizing = "border-box";
}
