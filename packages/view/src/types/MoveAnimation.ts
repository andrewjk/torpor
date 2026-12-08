/**
 * An element that animates moving with its keyed list item (the
 * `transition-move` attribute)
 */
export default interface MoveAnimation {
	el: HTMLElement;
	/** The Web Animations API options, or a duration in ms */
	options?: number | KeyframeAnimationOptions;
	/** The move that is running, if any */
	animation: globalThis.Animation | null;
}
