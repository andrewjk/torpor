import type Component from "./Component";

/**
 * A component made by `lazy`, which loads the real component the first time
 * it renders.
 */
type LazyComponent<P = any> = Component<P> & {
	/**
	 * Starts loading the component, if it hasn't started already (e.g. when
	 * the user hovers over something that will show it).
	 *
	 * @returns A promise that resolves with the loaded component
	 */
	preload: () => Promise<Component<P>>;
};

export default LazyComponent;
