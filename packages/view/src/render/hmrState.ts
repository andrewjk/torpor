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

const HMR_SYMBOL: unique symbol = Symbol.for("torp.Hmr");

/**
 * Shared hot-reload state, which is only set while a hot-reloadable (dev)
 * component renders
 */
const hmrState: HmrState = ((globalThis as any)[HMR_SYMBOL] ??= {
	frame: null,
} satisfies HmrState);

export default hmrState;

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
