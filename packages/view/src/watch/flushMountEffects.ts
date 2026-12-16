import devContext from "../dev/devContext";
import context from "../render/context";
import type Cleanup from "../types/Cleanup";
import type Region from "../types/Region";
import { EFFECT_TYPE } from "../types/constants";
import $peek from "./$peek";
import $run from "./$run";
import clearSources from "./clearSources";
import deactivateSources from "./deactivateSources";

/**
 * Runs the collected `$onmount`/`onmount` callbacks — once, after the
 * component's markup has been added to the DOM (or, when hydrating, after
 * hydration is complete). Multiple callbacks run in the order they were
 * added.
 *
 * Each callback becomes an effect with `isMountEffect` set, so the keyed-list
 * reconciler's force-rerun path (`rerunRegionEffects`) skips it. Its body
 * also runs untracked: mount callbacks are once-only, so reactive reads
 * inside them do not subscribe. In dev builds a tracked pass warns when a
 * callback reads reactive state, since that is almost always a mistake — the
 * reactive part should be wrapped in `$run`.
 */
export default function flushMountEffects(): void {
	if (context.mountEffects.length === 0) return;
	// Take the queue before running it: a callback that writes state can
	// render new content, which flushes again, and must neither re-run the
	// callbacks here nor have its own mount effects dropped
	const effects = context.mountEffects.splice(0);
	const activeRegion = context.activeRegion;
	for (let effect of effects) {
		context.activeRegion = effect.region;
		$run(() => runMountCallback(effect.fn, effect.region), undefined, { isMountEffect: true });
	}
	context.activeRegion = activeRegion;
}

// DEV: the callbacks already warned about, by source, so a callback that runs
// for every instance of a component (e.g. an element's `onmount` in a list
// row) warns once instead of once per element
const warned = new Set<string>();

function runMountCallback(fn: () => Cleanup | void, region: Region): Cleanup | void {
	if (!devContext.enabled) {
		// Mount callbacks run once — reads inside must not create subscriptions
		return $peek(fn);
	}

	// DEV: run tracked so stray reactive reads can be detected, then detach
	// the subscriptions so the effect still never re-runs
	const result = fn();

	const effect = context.activeTarget;
	if (effect !== null && effect.type === EFFECT_TYPE && effect.firstSource !== null) {
		const source = fn.toString();
		if (!warned.has(source)) {
			warned.add(source);
			// Warned after the current render, when a new list row's region has
			// been linked into the region chain, so its component can be found
			queueMicrotask(() => warnReactiveRead(source, region));
		}
		deactivateSources(effect);
		clearSources(effect);
	}

	return result;
}

function warnReactiveRead(source: string, region: Region): void {
	const component = componentName(region);
	const shown = source.length > 300 ? source.substring(0, 300) + "…" : source;
	console.warn(
		"[torpor] A $onmount/onmount callback" +
			(component !== undefined ? ` in ${component}` : "") +
			" read reactive state, but mount callbacks run only once and will not " +
			"re-run. Wrap the reactive part in $run(), e.g. " +
			"$onmount(() => { $run(() => ...); }), or read it with $peek() if it " +
			"shouldn't react. (Shown once per callback.)\n" +
			shown,
	);
}

/**
 * DEV: the component a region is in, from the nearest enclosing hot-reload
 * wrapper's region (named `HMR <file and component>` by `t_hmr_wrap`).
 * Regions are a flat chain in which a region's ancestors are the earlier
 * regions with a lower depth than every region between them.
 */
function componentName(region: Region): string | undefined {
	let depth = Infinity;
	for (let r: Region | null = region; r !== null; r = r.previousRegion) {
		if (r.depth >= depth) continue;
		depth = r.depth;
		if (r.name?.startsWith("HMR ")) return r.name.substring(4);
	}
	return undefined;
}
