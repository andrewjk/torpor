import type Region from "../types/Region";
import clearRegion from "./clearRegion";
import context from "./context";
import { rememberSlotRefillDepth } from "./fillLayoutSlot";

/**
 * Clears a region that was created by `fillLayoutSlot`: tears down the
 * rendered content and its effects, leaving the surrounding layout intact
 * so the slot can be refilled.
 *
 * @param region The region to clear
 */
export default function clearLayoutSlot(region: Region): void {
	context.previousRegion = region.previousRegion!;
	// The refill that replaces this slot runs outside any render, so the depth
	// it must be ranked at can't be derived from `activeRegion`; record the
	// cleared region's depth for `fillLayoutSlot` to reuse
	const parent = region.startNode?.parentNode;
	if (parent) {
		// Also record where the slot sits in the region chain: the layout's
		// effects can re-run before the refill (its data is updated in
		// between), which leaves `previousRegion` on whatever region rendered
		// last. The region after the slot's subtree and the region the slot is
		// nested in locate it instead. (Found before clearing, which unlinks
		// the region.)
		let next = region.nextRegion;
		while (next !== null && next.depth > region.depth) {
			next = next.nextRegion;
		}
		let owner = region.previousRegion;
		while (owner !== null && owner.depth >= region.depth) {
			owner = owner.previousRegion;
		}
		rememberSlotRefillDepth(parent, region.depth, next, owner);
	}
	clearRegion(region);
}
