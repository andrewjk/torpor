import context from "../render/context";
import type Computed from "../types/Computed";
import checkComputed from "./checkComputed";
import { propagateFromSignal } from "./propagateSignal";

/** Orders computeds by `seq`, highest first, so the lowest can be popped. */
function bySeqDescending(a: Computed, b: Computed): number {
	// Not `b.seq - a.seq`, which is NaN for two `Infinity`s
	return a.seq < b.seq ? 1 : a.seq > b.seq ? -1 : 0;
}

/**
 * Checks the queued computeds (those whose sources changed) that must be
 * checked before the effect with the given `seq` runs, and tells their
 * readers (by queuing effects and further computeds) only if their values
 * changed. Returns true if any computed was handled, as that may have queued
 * effects that must run first.
 *
 * A computed is checked just before the first effect with a higher `seq`
 * than its own runs (see `Computed.seq`), which is when the first of its
 * readers would have checked it if propagation had walked through it.
 *
 * A computed that no effect reads (only computeds that are read outside of
 * effects) isn't checked, but its readers are told straight away, so they are
 * recomputed when next read.
 *
 * Some other computeds are not checked here either, and their readers are told straight
 * away, as if the computed changed; they re-check it when they re-run, or
 * skip it if they are disposed first:
 * - `$async` computeds and those tainted by a suspended read, so that a
 *   fetch is only started by a reader
 * - running computeds (a computed that wrote to one of its own sources)
 * - computeds that throw, so that the error reaches the reader (and its
 *   error boundary), and isn't thrown for a reader that is disposed first
 */
export default function checkQueuedComputeds(beforeSeq: number): boolean {
	const queue = context.computedsToCheck;
	let handled = false;
	let sorted = 0;
	while (queue.length > 0) {
		if (queue.length !== sorted) {
			queue.sort(bySeqDescending);
			sorted = queue.length;
		}

		const computed = queue[queue.length - 1];

		// It was already checked by a read, which told its readers, or its
		// readers have gone (e.g. disposed by a control statement): leave it
		// to be recomputed when it's next read
		if (!computed.queued || computed.firstTarget === null) {
			computed.queued = false;
			queue.pop();
			sorted--;
			continue;
		}

		// No effect reads it (see above)
		if (computed.seq === Infinity) {
			computed.queued = false;
			queue.pop();
			sorted--;
			handled = true;
			propagateFromSignal(computed);
			continue;
		}

		// A reader runs first: it may no longer read the computed
		if (computed.seq >= beforeSeq) break;

		queue.pop();
		sorted--;
		handled = true;

		if (computed.isAsync || computed.didSuspend || computed.running) {
			computed.queued = false;
			propagateFromSignal(computed);
			continue;
		}

		try {
			// Tells the computed's readers if its value changed
			checkComputed(computed);
		} catch {
			// The error is thrown again when a reader reads it
			computed.queued = false;
			propagateFromSignal(computed);
		}
	}
	return handled;
}
