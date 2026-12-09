import { proxyDataSymbol } from "../watch/symbols";

/**
 * The state objects that one render of a hot-reloadable component created with
 * `$watch`, in call order, and those of the render it replaces, if any.
 */
export interface HmrFrame {
	/** The previous render's state objects, to carry values over from */
	previous: object[] | undefined;
	/** The state objects created by this render */
	states: object[];
	/**
	 * Whether the component's own script is still running: state that the
	 * generated UI code creates (props for child components, slot props) is
	 * rebuilt from the new code rather than carried over
	 */
	open: boolean;
}

interface HmrState {
	/** The frame of the component render that is running, if any */
	frame: HmrFrame | null;
}

/**
 * Gets the shared hot-reload state, which is only set while a hot-reloadable
 * (dev) component renders. It's created on first use rather than when the
 * module loads, so production bundles, which never call it, can drop it.
 */
export default function getHmrState(): HmrState {
	return ((globalThis as any)[Symbol.for("torp.Hmr")] ??= {
		frame: null,
	} satisfies HmrState);
}

/**
 * Records a state object created with `$watch`, if a hot-reloadable
 * component's own script is running. Installed as `$watch`'s hook by
 * `t_hmr_wrap`, so it's only called in dev builds.
 */
export function watchHmrState(object: object): void {
	const frame = getHmrState().frame;
	if (frame !== null && frame.open && object !== undefined && object !== null) {
		if ((object as any)[proxyDataSymbol] === undefined) {
			captureHmrState(frame, object);
		}
	}
}

/**
 * Records a state object that a component's script created with `$watch`,
 * after first copying the values of the state object at the same position
 * from the render it replaces into it.
 *
 * Only data values are copied, and only for keys that both objects have as
 * data: getters, methods and new keys come from the new code.
 */
export function captureHmrState(frame: HmrFrame, object: object): void {
	const index = frame.states.length;
	frame.states.push(object);

	const previous = frame.previous?.[index];
	if (previous === undefined || previous === object) return;

	if (Array.isArray(object)) {
		if (Array.isArray(previous)) {
			object.length = 0;
			object.push(...previous);
		}
		return;
	}

	if (
		Object.getPrototypeOf(object) !== Object.prototype ||
		Object.getPrototypeOf(previous) !== Object.prototype
	) {
		return;
	}

	for (const key of Object.keys(previous)) {
		const from = Object.getOwnPropertyDescriptor(previous, key);
		const to = Object.getOwnPropertyDescriptor(object, key);
		if (
			from !== undefined &&
			to !== undefined &&
			"value" in from &&
			"value" in to &&
			to.writable === true &&
			typeof from.value !== "function" &&
			typeof to.value !== "function"
		) {
			(object as any)[key] = from.value;
		}
	}
}
