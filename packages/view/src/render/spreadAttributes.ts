import type Cleanup from "../types/Cleanup";
import $onmount from "../watch/$onmount";
import buildClasses from "./buildClasses";
import buildStyles from "./buildStyles";
import setAttribute from "./setAttribute";

interface SpreadState {
	names: Set<string>;
	listeners: Map<string, EventListener>;
	/** The spread's latest `onmount`, run when the element mounts */
	mount?: (el: Element) => Cleanup | void;
}

const spreadStates = new WeakMap<Element, SpreadState[]>();

/**
 * Sets the attributes and event listeners in a spread (`<div {...attrs}>`)
 * on an element, inside a `$run` (compiled as `t_spread`). Names that the
 * element sets explicitly are skipped, so explicit attributes win, and
 * attributes and listeners that a previous run set but this one doesn't are
 * removed. An `onmount` function in the spread runs once the element mounts,
 * like the attribute, unless the element sets its own.
 *
 * @param el The element
 * @param values The object being spread
 * @param explicit The names of the attributes the element sets itself
 * @param index Which of the element's spreads this is
 * @param scope The element's scoped-style class, to keep when the spread sets
 *   its class
 */
export default function spreadAttributes(
	el: Element,
	values: Record<string, any> | null | undefined,
	explicit: string[],
	index = 0,
	scope?: string,
): void {
	let states = spreadStates.get(el);
	if (states === undefined) {
		states = [];
		spreadStates.set(el, states);
	}
	const first = states[index] === undefined;
	const state = (states[index] ??= { names: new Set(), listeners: new Map() });
	state.mount = undefined;

	const names = new Set<string>();
	const listeners = new Map<string, EventListener>();
	if (values != null) {
		for (const [name, value] of Object.entries(values)) {
			if (explicit.includes(name)) continue;
			if (name === "onmount") {
				if (typeof value === "function") state.mount = value;
			} else if (name.startsWith("on") && typeof value === "function") {
				const type = name.substring(2);
				listeners.set(type, value);
				const old = state.listeners.get(type);
				if (old !== value) {
					if (old !== undefined) el.removeEventListener(type, old);
					el.addEventListener(type, value);
				}
			} else if (typeof value === "function" || typeof value === "symbol") {
				// Not an attribute
			} else {
				names.add(name);
				setSpreadAttribute(el, name, value, scope);
			}
		}
	}

	// Remove what was set last time but isn't now
	for (const [type, old] of state.listeners) {
		if (!listeners.has(type)) el.removeEventListener(type, old);
	}
	for (const name of state.names) {
		if (!names.has(name)) setSpreadAttribute(el, name, undefined, scope);
	}

	state.names = names;
	state.listeners = listeners;

	// Like the attribute, `onmount` runs once, when the element mounts, with
	// whichever function the spread holds by then
	if (first && state.mount !== undefined) {
		$onmount(() => state.mount?.(el));
	}
}

function setSpreadAttribute(el: Element, name: string, value: any, scope?: string) {
	if (name === "class") {
		const classes = value == null || value === false ? (scope ?? "") : buildClasses(value, scope);
		if (classes === "") {
			el.removeAttribute("class");
		} else {
			el.setAttribute("class", classes);
		}
	} else if (name === "style") {
		const styles = value == null || value === false ? "" : buildStyles(value);
		if (styles === "") {
			el.removeAttribute("style");
		} else {
			el.setAttribute("style", styles);
		}
	} else {
		setAttribute(el, name, value === true ? "" : value);
	}
}
