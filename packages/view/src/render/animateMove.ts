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

/**
 * Measures the elements of a list's items that animate moves, before the list
 * is reconciled, and returns a function that animates them to where they end
 * up (or null when no item animates moves).
 *
 * Installed on `context.measureMoves` by `animateMove`, so that apps which
 * never use `transition-move` don't bundle it.
 */
function measureMoves(items: ListItem[]): (() => void) | null {
	let measured: Measured[] | null = null;
	for (const item of items) {
		const moves = item.moves;
		if (moves === undefined) continue;
		for (let i = moves.length - 1; i >= 0; i--) {
			const move = moves[i]!;
			// An element whose @if branch was cleared is gone for good
			if (!move.el.isConnected) {
				moves.splice(i, 1);
				continue;
			}
			// Measure where it is now, mid-move if it was moving, and then
			// stop that move, so that the next starts from here
			(measured ??= []).push({ move, rect: move.el.getBoundingClientRect() });
			move.animation?.cancel();
			move.animation = null;
		}
	}
	if (measured === null) return null;

	return () => {
		for (const { move, rect } of measured) {
			const el = move.el;
			// Removed with its item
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
	};
}
