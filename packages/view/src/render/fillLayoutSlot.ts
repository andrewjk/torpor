import devContext from "../dev/devContext";
import { setDevSlotDepth } from "../dev/titleWarning";
import type Component from "../types/Component";
import type Region from "../types/Region";
import type SlotRender from "../types/SlotRender";
import context from "./context";
import newRegion from "./newRegion";
import popRegion from "./popRegion";
import pushRegion from "./pushRegion";

// Where a layout-slot region that `clearLayoutSlot` removed was, keyed by the
// DOM node the slot renders into, for the fill that replaces it. A refill runs
// outside any component render, where `context.activeRegion` and
// `context.previousRegion` are stale, so neither the depth nor the place in the
// region chain can be derived from them; reusing the cleared region's keeps the
// replacement ranked and linked exactly where it was.
export interface RefillPlace {
	/** The cleared region's depth */
	depth: number;
	/** The region that followed the cleared one's subtree, if any */
	next: Region | null;
	/** The nearest region the cleared one was nested in */
	owner: Region | null;
}
const refillPlaces = new WeakMap<ParentNode, RefillPlace>();

/**
 * Records the place of a cleared layout-slot region for the fill that replaces
 * it (see `clearLayoutSlot`).
 *
 * @param parent The node the slot renders into
 * @param depth The cleared region's depth
 * @param next The region that followed the cleared one's subtree
 * @param owner The nearest region the cleared one was nested in
 */
export function rememberSlotRefillDepth(
	parent: ParentNode,
	depth: number,
	next: Region | null = null,
	owner: Region | null = null,
): void {
	refillPlaces.set(parent, { depth, next, owner });
}

/**
 * Finds where a region sits in the region chain, for re-rendering something
 * in its place after it is cleared: its depth, the region after its subtree
 * and the region it is nested in. (Call before clearing, which unlinks it.)
 */
export function findRegionPlace(region: Region): RefillPlace {
	let next = region.nextRegion;
	while (next !== null && next.depth > region.depth) {
		next = next.nextRegion;
	}
	let owner = region.previousRegion;
	while (owner !== null && owner.depth >= region.depth) {
		owner = owner.previousRegion;
	}
	return { depth: region.depth, next, owner };
}

/**
 * Returns the region a refilled slot region should be linked after: just
 * before the region that followed the cleared slot, or, when nothing did (or
 * that region has since been released), after the last region nested in the
 * slot's owner. Anything else the layout rendered in between (a control block
 * before the slot that re-ran while the slot was empty) stays ahead of the
 * slot, so clearing the slot later doesn't take it along.
 */
export function regionPlacePrevious(place: RefillPlace): Region | null {
	if (place.next !== null && place.next.depth !== -2 && place.next.previousRegion !== null) {
		return place.next.previousRegion;
	}
	const owner = place.owner;
	if (owner === null || owner.depth === -2) return null;
	let last = owner;
	while (last.nextRegion !== null && last.nextRegion.depth > owner.depth) {
		last = last.nextRegion;
	}
	return last;
}

/**
 * Renders a component into a persistent layout slot, and returns the region
 * it was rendered into. Used by the layout engine during navigation: the
 * component is created inside `parent` at `anchor`, with `slot` as its child
 * slot render, and the returned region can later be passed to
 * `clearLayoutSlot` to tear the page down — leaving the layout itself
 * intact — before refilling the slot.
 *
 * @param component The component to render into the slot
 * @param slot The slot render to pass to the component
 * @param parent The parent node to render into
 * @param anchor The node to insert content before, or null to append
 * @param $props Optional props to pass to the component
 * @param $context Optional context to pass to the component
 */
export default function fillLayoutSlot(
	component: Component,
	slot: SlotRender,
	parent: ParentNode,
	anchor: Node | null,
	$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
): Region {
	const region = newRegion(devContext.enabled ? "Layout slot" : undefined);
	region.layoutSlot = true;
	const place = refillPlaces.get(parent);
	if (place !== undefined) {
		const previous = regionPlacePrevious(place);
		if (previous !== null) {
			context.previousRegion = previous;
		}
	}
	const oldRegion = pushRegion(region, true);

	// Rank the region as a child of the region the slot is rendered into:
	// `pushRegion` derived that from `activeRegion`, which is correct during a
	// render — the layout's region, or the branch region when the slot itself
	// is inside a control block. Do NOT derive it from `previousRegion`: the
	// chain tail can be a control branch that rendered before the slot, and
	// ranking the slot as that branch's descendant makes `clearRegion` release
	// the slot (tearing down the page's effects) when the branch is cleared.
	//
	// An imperative refill (after `clearLayoutSlot`) runs outside any render,
	// where `activeRegion` is stale; it reuses the cleared region's depth
	// instead (see `refillPlaces`).
	if (place !== undefined) {
		region.depth = place.depth;
		refillPlaces.delete(parent);
	}

	// In dev, note which layout slot is rendering, so that a page's title over
	// its layouts' isn't reported as competing (see dev/titleWarning.ts)
	const previousSlotDepth = devContext.enabled ? setDevSlotDepth(region.depth) : -1;

	component($props, $context, { _: slot }, parent, anchor);

	if (devContext.enabled) {
		setDevSlotDepth(previousSlotDepth);
	}

	popRegion(oldRegion);

	return region;
}
