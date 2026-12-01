const spreadKeys = new WeakMap<object, Set<string>[]>();

/**
 * Copies the props in a spread (`<Child {...props} />`) onto a child
 * component's props, inside a `$run` (compiled as `t_spread_props`). Names
 * the component is given explicitly are skipped, so explicit props win, and
 * props that a previous run set but this one doesn't are deleted.
 *
 * @param props The child's `$watch` props object
 * @param values The object being spread
 * @param explicit The names of the props the component is given explicitly
 * @param index Which of the component's spreads this is
 */
export default function spreadProps(
	props: Record<string, any>,
	values: Record<string, any> | null | undefined,
	explicit: string[],
	index = 0,
): void {
	let states = spreadKeys.get(props);
	if (states === undefined) {
		states = [];
		spreadKeys.set(props, states);
	}
	const previous = states[index] ?? new Set<string>();

	const keys = new Set<string>();
	if (values != null) {
		for (const [name, value] of Object.entries(values)) {
			if (explicit.includes(name)) continue;
			keys.add(name);
			props[name] = value;
		}
	}
	for (const name of previous) {
		if (!keys.has(name)) delete props[name];
	}
	states[index] = keys;
}
