/**
 * Where an `AbortSignal` was in a worker call's arguments: the argument's
 * index, and whether it was the argument itself or its `signal` property
 * (`fn(rows, { signal })`). Signals can't be sent to a worker, so they're taken
 * out on the page and a new one, aborted along with the page's, is put back in
 * the worker.
 */
export type SignalPlace = [index: number, inOptions: boolean];

/**
 * Takes the first `AbortSignal` out of a call's arguments: an argument that is
 * a signal, or a plain object argument's `signal` property.
 */
export function takeSignal(args: unknown[]): {
	args: unknown[];
	signal?: AbortSignal;
	place?: SignalPlace;
} {
	for (let i = 0; i < args.length; i++) {
		const arg = args[i];
		if (arg instanceof AbortSignal) {
			const rest = args.slice();
			rest[i] = undefined;
			return { args: rest, signal: arg, place: [i, false] };
		}
		if (isPlainObject(arg) && arg.signal instanceof AbortSignal) {
			const { signal, ...options } = arg;
			const rest = args.slice();
			rest[i] = options;
			return { args: rest, signal: signal as AbortSignal, place: [i, true] };
		}
	}
	return { args };
}

/** Puts a signal back where `takeSignal` took one from. */
export function putSignal(args: unknown[], place: SignalPlace, signal: AbortSignal): void {
	const [index, inOptions] = place;
	if (inOptions) {
		args[index] = { ...(args[index] as object), signal };
	} else {
		args[index] = signal;
	}
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	if (value === null || typeof value !== "object") return false;
	const proto = Object.getPrototypeOf(value);
	return proto === Object.prototype || proto === null;
}
