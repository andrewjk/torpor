import context from "../render/context";
import type Computed from "../types/Computed";
import type ProxySignal from "../types/ProxySignal";
import type Subscription from "../types/Subscription";
import { COMPUTED_TYPE } from "../types/constants";

/**
 * If there's an active target, subscribe it to this signal, so that it will be
 * run when the signal changes.
 */
export default function trackSignal(signal: ProxySignal | Computed): void {
	const target = context.activeTarget;
	if (target !== null) {
		// Fast path: a re-run usually reads the same sources in the same order
		// as the previous run, and the source list is kept in read order, so
		// the subscription we want is usually the one after the last one read
		const lastTracked = target.lastTrackedSource;
		const expected = lastTracked === null ? target.firstSource : lastTracked.nextSource;
		if (expected !== null && expected.source === signal) {
			expected.active = true;
			target.lastTrackedSource = expected;
			return;
		}

		// Slow path: walk the target's existing sources (typically a handful)
		// to look for an existing subscription we can re-use, instead of
		// walking the signal's target list. A popular signal (e.g. a parent's
		// `selected` flag fanned out to thousands of list-item effects) can
		// have a very long target list, which made subscription O(N) per call
		// and O(N²) total — the dominant cost in the js-framework-bench
		// `runlots` op. The target's source list is bounded by the number of
		// distinct signals this single effect depends on (almost always <10).
		for (
			let existingSub: Subscription | null = target.firstSource;
			existingSub !== null;
			existingSub = existingSub.nextSource
		) {
			if (existingSub.source === signal) {
				// An active subscription is a repeated read in this run: leave
				// the read position alone. An inactive one was read out of
				// order: continue from it
				if (!existingSub.active) {
					existingSub.active = true;
					target.lastTrackedSource = existingSub;
				}
				return;
			}
		}

		// No existing subscription — create a new one. Insert it into the
		// target's source list after the last subscription read, to keep that
		// list in read order. Prepend it to the signal's target list to keep
		// this O(1); the order of subscriptions within a signal's target list
		// has no semantic meaning (effect run order is decided by creation
		// order, not subscription order).
		const oldFirstTarget = signal.firstTarget;
		const sub: Subscription = {
			source: signal,
			target: target,
			previousTarget: null,
			nextTarget: oldFirstTarget,
			nextSource: expected,
			active: true,
			recalc: false,
		};
		if (oldFirstTarget !== null) {
			oldFirstTarget.previousTarget = sub;
		}
		signal.firstTarget = sub;
		if (lastTracked === null) {
			target.firstSource = sub;
		} else {
			lastTracked.nextSource = sub;
		}
		target.lastTrackedSource = sub;

		// A computed is checked before the first of its readers runs (see
		// `Computed.seq`)
		if (signal.type === COMPUTED_TYPE && target.seq < signal.seq) {
			lowerSeq(signal, target.seq);
		}
	}
}

/**
 * Lowers the `seq` of a computed, and of the computeds it reads, as they are
 * now read by an effect created earlier.
 */
function lowerSeq(computed: Computed, seq: number): void {
	computed.seq = seq;
	for (let sub = computed.firstSource; sub !== null; sub = sub.nextSource) {
		const source = sub.source;
		if (source.type === COMPUTED_TYPE && seq < source.seq) {
			lowerSeq(source, seq);
		}
	}
}
