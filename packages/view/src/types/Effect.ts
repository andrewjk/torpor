import type Cleanup from "./Cleanup";
import type Computed from "./Computed";
import type ProxySignal from "./ProxySignal";
import type Region from "./Region";
import type Subscription from "./Subscription";
import { EFFECT_TYPE } from "./constants";

/**
 * An effect that is run and re-run when the properties it depends on change.
 */
export default interface Effect {
	/**
	 * EFFECT.
	 */
	type: typeof EFFECT_TYPE;

	/**
	 *
	 * @returns An optional cleanup function, to run when the effect is re-run or disposed.
	 */
	run: () => Cleanup | void;

	/**
	 * The optional cleanup function that may have been returned from the run function.
	 */
	cleanup: Cleanup | void;

	/**
	 * The first signal or computed that causes this effect to be run.
	 */
	firstSource: Subscription | null;

	/**
	 * The last source subscription read (re-used or created) in the current
	 * run, so that `trackSignal` can check the subscription after it first:
	 * a run that reads the same sources in the same order as the previous
	 * one re-uses each subscription in O(1), and new subscriptions are
	 * inserted here, so the list stays in read order. Reset by
	 * `deactivateSources` and `clearSources`; always null or a subscription
	 * still in the source list.
	 */
	lastTrackedSource: Subscription | null;

	/*
	 * The effect that is run after this one, which may be a sibling or child.
	 */
	nextEffect: Effect | null;

	/**
	 * The number of children of this effect.
	 */
	extent: number;

	/**
	 * Monotonic creation order, assigned by `$run`. The effect queue is run in
	 * this order, so an effect always re-runs before effects that were created
	 * while it was running (its "children" — e.g. a control statement's branch
	 * effects). That is what lets a branch be disposed before its own bindings
	 * re-run when the branch's condition turns false.
	 */
	seq: number;

	/**
	 * True once the effect's owning region has been released (`clearRegion`).
	 * A destroyed effect is skipped if it's still queued: e.g. an `@if`
	 * branch's bindings must not run again in the same flush in which the
	 * control statement disposed the branch.
	 */
	destroyed: boolean;

	/**
	 * True while the effect is linked into the current run queue. Reset as
	 * soon as the effect is processed, so a signal write later in the same
	 * flush — or during the effect's own run — can correctly re-queue it.
	 */
	queued: boolean;

	/**
	 * How many times this effect has run in the current flush. Used by
	 * `triggerEffects` to detect runaway cycles (effects that keep re-queuing
	 * each other) without limiting the size of a legitimate flush. Reset at
	 * the end of each flush.
	 */
	flushRuns: number;

	/**
	 * True if the effect encountered an exception in its last run.
	 */
	didError: boolean;

	/**
	 * True if the effect's last run read a suspended (`didSuspend`) computed.
	 * Set by the proxy get trap's suspend-taint propagation and reset at the
	 * start of each run. Read by `triggerEffects` to detect a crash that may
	 * have been caused by a pending value.
	 */
	didSuspend: boolean;

	/**
	 * The suspended computeds read during the effect's current (or last
	 * failed) run, recorded by `suspendRead`. Cleared at the start of each
	 * run. Read by `triggerEffects` when a run throws with no error boundary
	 * to handle it: the effect is re-subscribed to these so the promise's
	 * resolve re-runs it, turning a crash on a pending read's `undefined`
	 * into a self-healing one-off error instead of a permanently dead
	 * effect.
	 */
	suspendSources: Set<Computed> | null;

	/**
	 * The name of the effect, for debugging.
	 */
	name?: string;

	/**
	 * The region that was active when this effect was created, and which
	 * owns its cleanup. Used by `routeEffectError` to walk to the nearest
	 * enclosing error boundary.
	 */
	region?: Region | null;

	/**
	 * The effect's source signals, captured just before `clearSources` runs
	 * after a failed run (see `runEffect`). Read by `routeEffectError` so an
	 * error boundary can hold the subscriptions needed for recovery.
	 */
	errorSources?: (ProxySignal | Computed)[] | null;

	/**
	 * True when this effect wraps a `$onmount`/`onmount` callback (created by
	 * `flushMountEffects`). Mount callbacks run once per region mount and
	 * must NOT be force re-run by the keyed-list reconciler's
	 * `rerunEffectsOnRegion` — doing so would re-fire `onmount` on every item
	 * update. Their bodies are also run untracked, so they never gain signal
	 * subscriptions and never re-run reactively.
	 */
	isMountEffect?: boolean;

	/**
	 * When set, a bitmask of the `@for` loop-variable positions that this
	 * effect's body reads (computed at compile time by scanning for
	 * substituted data-bag paths). Bit N corresponds to the Nth for-var.
	 * Used by `rerunRegionEffects` on the no-proxy keyed-list path to skip
	 * effects that don't depend on any of the changed for-vars via a single
	 * bitwise AND.
	 *
	 * - `undefined`: dependency info not available — re-run unconditionally
	 *   (backward-compatible behaviour for effects emitted outside the
	 *   for-body builders, e.g. mount-time animations).
	 * - `0`: the effect reads no for-vars at all — skip on any field change
	 *   (it has its own signal subscriptions for other reactive state).
	 * - `> 0`: re-run only when `(forVarMask & changedMask) !== 0`.
	 */
	forVarMask?: number;
}
