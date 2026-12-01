import type ServerSlotRender from "./ServerSlotRender";

/**
 * A component that generates HTML. Server components are async so that a
 * `source: "server"` `@await` boundary can fetch during the render (see
 * ASYNC.md → "Server rendering"); call sites await the result, which also
 * accepts the plain object a component without boundaries effectively
 * resolves to. `P` is the type of its props.
 */
type ServerComponent<P = Record<PropertyKey, any>> = (
	$props?: P,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, ServerSlotRender>,
) => Promise<{ body: string; head: string }>;

export default ServerComponent;
