/**
 * Custom elements are only defined in the browser: on the server this does
 * nothing, so that a module which defines one can still be imported during
 * server rendering.
 */
export default function defineCustomElement(..._args: unknown[]): CustomElementConstructor {
	return class {} as unknown as CustomElementConstructor;
}
