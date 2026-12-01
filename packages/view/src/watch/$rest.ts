/**
 * Returns the props a component didn't take for itself, to pass on with a
 * spread (`<div {...$rest($props, "tag", "size")}>`). It's a live view of
 * `$props`, not a copy: reading it reads `$props`, so it stays reactive,
 * including when props are added or removed.
 *
 * @param props The component's `$props`
 * @param omit The names to leave out
 */
export default function $rest<T extends Record<PropertyKey, any>, K extends keyof T>(
	props: T,
	...omit: K[]
): Omit<T, K> {
	const omitted = new Set<PropertyKey>(omit);
	return new Proxy(props, {
		get(target, key) {
			return omitted.has(key) ? undefined : Reflect.get(target, key);
		},
		has(target, key) {
			return !omitted.has(key) && Reflect.has(target, key);
		},
		ownKeys(target) {
			return Reflect.ownKeys(target).filter((key) => !omitted.has(key));
		},
		getOwnPropertyDescriptor(target, key) {
			return omitted.has(key) ? undefined : Reflect.getOwnPropertyDescriptor(target, key);
		},
		set() {
			throw new Error("$rest() is read-only");
		},
		deleteProperty() {
			throw new Error("$rest() is read-only");
		},
	}) as Omit<T, K>;
}
