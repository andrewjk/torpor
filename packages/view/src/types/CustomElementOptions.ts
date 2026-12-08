import type CustomElementPropType from "./CustomElementPropType";

/**
 * Options for `defineCustomElement`.
 */
type CustomElementOptions = {
	/**
	 * The component's props, which are read from attributes (in kebab-case)
	 * and can be set as properties. Either a list of names, whose attributes
	 * are passed as strings, or names mapped to how their attributes are
	 * converted.
	 */
	props?: string[] | Record<string, CustomElementPropType>;
	/**
	 * Events that the element dispatches: for each name, the component gets an
	 * `on<name>` prop that dispatches a bubbling, composed `CustomEvent` with
	 * that name, whose `detail` is the first argument it's called with.
	 */
	events?: string[];
	/**
	 * Renders the component into a shadow root rather than into the element
	 * itself. `true` attaches an open one.
	 */
	shadow?: boolean | ShadowRootInit;
	/**
	 * CSS for the shadow root (as text or constructed stylesheets), which page
	 * styles, including the component's own scoped styles, don't reach.
	 */
	styles?: string | (string | CSSStyleSheet)[];
	/** The root `$context` that the component and its descendants inherit. */
	context?: Record<PropertyKey, any>;
};

export default CustomElementOptions;
