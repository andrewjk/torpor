import type Region from "../types/Region";
import context from "./context";

/**
 * Starts the exit transitions of a region's own elements, and returns their
 * animations (or null if there are none). Elements of child regions that only
 * group a component's content (`transparent`) are the region's own; those of
 * nested `@if`/`@for` blocks aren't.
 *
 * Called by `clearRegion` through `context.startExits`, which `addAnimation`
 * installs, so that apps which never use transitions tree-shake it out.
 */
export default function startExits(region: Region): Animation[] | null {
	// `animate` adds the animations it starts to the active region's
	const collector = { animations: null } as Region;
	const savedRegion = context.activeRegion;
	context.activeRegion = collector;
	runExits(region);
	// Whether the latest region at each depth is the cleared region, or a
	// transparent region within it
	const own: boolean[] = [];
	own[region.depth] = true;
	let child = region.nextRegion;
	while (child !== null && child.depth > region.depth) {
		const isOwn = own[child.depth - 1] === true;
		if (isOwn) {
			runExits(child);
		}
		own[child.depth] = isOwn && child.transparent === true;
		child = child.nextRegion;
	}
	context.activeRegion = savedRegion;
	return collector.animations !== null ? Array.from(collector.animations) : null;
}

function runExits(region: Region): void {
	const exits = region.exits;
	if (exits === undefined) return;
	region.exits = undefined;
	for (const exit of exits) {
		if (!exit.el.isConnected) continue;
		// An element that is still running its enter transition reverses it
		// (with the region's other animations), which is smoother than
		// starting the exit from the end. One that finished drops it, so that
		// its exit isn't fighting the enter's held end state
		let entering = false;
		if (region.animations !== null) {
			for (const a of region.animations) {
				if ((a.effect as KeyframeEffect | null)?.target !== exit.el) continue;
				if (a.playState === "running") {
					entering = true;
				} else {
					a.cancel();
					region.animations.delete(a);
				}
			}
		}
		if (!entering) {
			exit.start();
		}
	}
}
