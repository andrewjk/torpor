/** A promise, with the functions that settle it */
export interface Deferred<T> {
	/** The promise, to return from a fake function */
	promise: Promise<T>;
	/** Fulfills the promise */
	resolve: (value: T | PromiseLike<T>) => void;
	/** Rejects the promise */
	reject: (reason?: unknown) => void;
}

/**
 * Creates a promise that a test settles when it chooses. Return it from a
 * fake API, check the state while the call is in flight, then `resolve` or
 * `reject` it:
 *
 * ```ts
 * const saved = deferred<void>();
 * const cart = createCart({ save: () => saved.promise });
 *
 * const saving = cart.save();
 * expect(cart.state.saving).toBe(true);
 *
 * saved.resolve();
 * await saving;
 * expect(cart.state.saving).toBe(false);
 * ```
 */
export function deferred<T = void>(): Deferred<T> {
	let resolve!: Deferred<T>["resolve"];
	let reject!: Deferred<T>["reject"];
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}
