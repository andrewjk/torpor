import type Component from "../types/Component";
import type ServerComponent from "../types/ServerComponent";

/**
 * The server's `wrapComponent`: a server component takes `(props, context,
 * slots)`. Typed with the client's `Component`, as `.torp` imports are, so that
 * code shared by both builds type checks once.
 */
export default function wrapComponent(
	component: Component,
	mapProps: (props: Record<PropertyKey, any>) => Record<PropertyKey, any>,
): Component {
	const server = component as unknown as ServerComponent;
	const wrapped: ServerComponent = (props, context, slots) =>
		server(mapProps(props ?? {}), context, slots);
	return wrapped as unknown as Component;
}
