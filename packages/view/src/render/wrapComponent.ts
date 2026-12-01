import type Component from "../types/Component";

/**
 * Makes a component that renders `component` with props from `mapProps`, the
 * same way on the server and the client, where components take their
 * arguments in a different order. For library code that makes components at
 * run time, like one component per part of a primitive.
 *
 * `mapProps` receives the props the component was given. Return them, changed,
 * or an object that keeps them (like `{ config, props }`), so that reactivity
 * and `&` bindings still reach the parent.
 *
 * The wrapped component's props are `P`, the type `mapProps` takes, so it can
 * declare props for `torp-check` to check.
 *
 * @param component The component to render
 * @param mapProps Makes the props to render it with
 */
export default function wrapComponent<P = Record<PropertyKey, any>, Q = any>(
	component: Component<Q>,
	mapProps: (props: P) => Q,
): Component<P> {
	return (parent, anchor, props, context, slots) =>
		component(parent, anchor, mapProps(props ?? ({} as P)), context, slots);
}
