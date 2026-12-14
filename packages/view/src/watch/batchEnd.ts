import context from "../render/context";
import devAssert from "../dev/devAssert";
import triggerEffects from "./triggerEffects";

export default function batchEnd(): void {
	devAssert(context.batch > 0, "batchEnd called without a matching batchStart");
	if (context.batch > 1) {
		context.batch--;
		return;
	}

	// Nothing was queued or written in this batch (e.g. a top-level effect
	// that only read state): skip the flush, which would otherwise sort,
	// walk and reset an empty queue
	if (
		context.effectsToRun.length === 0 &&
		context.computedsToCheck.length === 0 &&
		context.firstSignalToUpdate === null
	) {
		context.batch = 0;
		context.previousEffect = null;
		return;
	}

	try {
		triggerEffects();
	} finally {
		context.batch = 0;
		context.previousEffect = null;
	}
}
