import $run from "../watch/$run";
import animate from "./animate";
import context from "./context";

/**
 * Runs the animations stashed by `addAnimation` (`context.stashedAnimations`)
 * when their element has been added to the DOM.
 *
 * Kept in its own module (imported only by `addAnimation`) rather than in
 * `runMountSideEffects`: this way a component that never uses a
 * `transition`/`transition-in`/`transition-out` attribute never imports
 * `t_animate`, so this module — and `animate.ts` with it — is tree-shaken
 * out of the bundle. `runMountSideEffects` reaches the runner through
 * `context.runAnimations`, which stays null until `addAnimation` installs it.
 */
export default function runAnimations(): void {
	for (let animation of context.stashedAnimations) {
		if (animation.in !== undefined) {
			context.activeRegion = animation.region;
			$run(function runMountSideEffectsAnimation() {
				void animate(animation.el, true, animation.in!.keyframes, animation.in!.options);
			});
		}
		if (animation.out !== undefined) {
			// Started by `clearRegion` when the block the element is in is
			// removed, before its nodes are, which waits for it to finish
			const el = animation.el;
			const out = animation.out;
			(animation.region.exits ??= []).push({
				el,
				start: () => {
					void animate(el, false, out.keyframes, out.options);
				},
			});
		}
	}
	context.stashedAnimations.length = 0;
}
