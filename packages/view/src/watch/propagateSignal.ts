import context from "../render/context";
import devAssert from "../dev/devAssert";
import type ProxyData from "../types/ProxyData";
import type ProxySignal from "../types/ProxySignal";
import type Subscription from "../types/Subscription";
import { EFFECT_TYPE, SIGNAL_TYPE } from "../types/constants";
import batchEnd from "./batchEnd";
import batchStart from "./batchStart";

/**
 * Tell the direct readers of a signal source (ProxySignal or Computed) that
 * it changed: mark each subscription as needing recalculation, queue effects
 * to re-run, and queue computeds to be checked. Shared between
 * `propagateSignal` (for proxy writes), `checkComputed` (when a queued
 * computed's value changed) and `$async`/`$refresh` (for async value
 * resolution).
 *
 * This doesn't walk past computeds: a computed's readers are only told once
 * it has been re-checked and its value has changed (see
 * `checkQueuedComputeds`), so writing to a source whose computed doesn't
 * change doesn't visit (or re-check) all of that computed's readers.
 *
 * Must be called inside `batchStart`/`batchEnd` — callers own the batch.
 */
export function propagateFromSignal(signal: { firstTarget: Subscription | null }): void {
	for (
		let targetSub: Subscription | null = signal.firstTarget;
		targetSub !== null;
		targetSub = targetSub.nextTarget
	) {
		// De-activate all targets, so they can be re-used/updated/deleted
		targetSub.active = false;
		targetSub.recalc = true;

		const target = targetSub.target;
		if (target.type === EFFECT_TYPE) {
			// Add the effect to the queue for running after triggering.
			// Dedupe on the `queued` flag — NOT on a link into the queue —
			// because link-based dedupe can't tell an effect still pending
			// in this flush from one that already ran earlier in this flush
			// but whose link hasn't been cleared yet. That gap silently
			// dropped re-queues for effects downstream of a computed whose
			// value oscillated within a single batch (e.g. a derived flag
			// during a props → state → props round-trip), freezing them at
			// a stale value.
			if (!target.queued) {
				target.queued = true;
				context.effectsToRun.push(target);
			}
		} else if (/*target.type === COMPUTED_TYPE*/ !target.recalc) {
			// This may need to be re-computed in the pull phase
			target.recalc = true;

			// If it has readers, check it before running effects, and tell
			// them if it changed. Without readers it's just recomputed when
			// it's next read
			if (target.firstTarget !== null) {
				target.queued = true;
				context.computedsToCheck.push(target);
			}
		}
	}
}

/**
 * When a signal is changed, we need to
 * - Set the signal's subscriptions to recalc
 * - Set any dependent computed values to recalc
 * - Gather dependent effects that will need to be re-run
 */
export default function propagateSignal(proxy: ProxyData, key: PropertyKey): void {
	let signal = proxy.signals.get(key) as ProxySignal;
	if (signal === undefined) return;

	// Don't hold on to the property's old value (see `ProxySignal.checked`)
	if (signal.type === SIGNAL_TYPE) {
		signal.checked = undefined;
	}

	if (signal.firstTarget !== null) {
		batchStart();

		try {
			// Add the signal to the context for updating after triggering.
			// Append via a tail pointer so this stays O(1), rather than walking
			// the whole chain on every write (which made batched mutations O(N²)).
			devAssert(
				(context.firstSignalToUpdate === null) === (context.lastSignalToUpdate === null),
				"Signal update chain head/tail out of sync",
			);
			if (context.lastSignalToUpdate === null) {
				context.firstSignalToUpdate = signal;
				context.lastSignalToUpdate = signal;
			} else if (signal.nextSignalToUpdate === null) {
				context.lastSignalToUpdate.nextSignalToUpdate = signal;
				context.lastSignalToUpdate = signal;
			}

			propagateFromSignal(signal);
		} finally {
			batchEnd();
		}
	}
}
