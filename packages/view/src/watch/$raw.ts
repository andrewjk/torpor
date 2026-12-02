import { rawObjects } from "./isWrappable";

/**
 * Marks an object so that `$watch` never wraps it in a proxy, and returns it.
 * Use it for objects whose identity or internals a proxy would break, like a
 * library's instances passed in props or kept in watched state. Replacing the
 * property that holds it is still reactive; changes inside it are not.
 *
 * The object isn't changed: it's remembered in a `WeakSet`.
 *
 * @param object The object to keep unwrapped
 */
export default function $raw<T extends object>(object: T): T {
	rawObjects.add(object);
	return object;
}
