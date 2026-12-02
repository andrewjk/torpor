import context from "./context";

/** How much mount-time work is queued, to discard what a failed render adds */
type PendingWork = [mountEffects: number, events: number, animations: number];

/** Notes how much mount-time work is queued before a render starts. */
export function notePendingWork(): PendingWork {
	return [
		context.mountEffects.length,
		context.stashedEvents.length,
		context.stashedAnimations.length,
	];
}

/**
 * Drops the mount callbacks, events and animations that a render queued
 * before it threw, so the next render doesn't run them against its own tree.
 * What was queued before it (by a host page an embed renders inside) stays.
 */
export function discardPendingWork(noted: PendingWork): void {
	context.mountEffects.length = Math.min(context.mountEffects.length, noted[0]);
	context.stashedEvents.length = Math.min(context.stashedEvents.length, noted[1]);
	context.stashedAnimations.length = Math.min(context.stashedAnimations.length, noted[2]);
}
