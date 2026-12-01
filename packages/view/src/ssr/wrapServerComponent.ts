import type Component from "../types/Component";
import type ServerComponent from "../types/ServerComponent";

/**
 * The server's `wrapComponent`: a server component takes `(props, context,
 * slots)`. Typed with the client's `Component`, as `.torp` imports are, so that
 * code shared by both builds type checks once.
 */
export default function wrapComponent<P = Record<PropertyKey, any>, Q = any>(
	component: Component<Q>,
	mapProps: (props: P) => Q,
): Component<P> {
	const server = component as unknown as ServerComponent<Q>;
	const wrapped: ServerComponent<P> = (props, context, slots) =>
		server(mapProps(props ?? ({} as P)), context, slots);
	return wrapped as unknown as Component;
}
