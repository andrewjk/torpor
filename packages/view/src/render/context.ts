import type Context from "../types/Context";
import type Region from "../types/Region";

const CONTEXT_SYMBOL: unique symbol = Symbol.for("torp.Context");

const context: Context =
	// @ts-ignore
	(globalThis[CONTEXT_SYMBOL] ??= {
		activeTarget: null,
		previousEffect: null,
		extent: 0,
		errorSources: null,
		batch: 0,
		registerComputed: null,

		effectsToRun: [],
		computedsToCheck: [],
		firstSignalToUpdate: null,
		lastSignalToUpdate: null,

		// These will definitely be set, in mount or render
		activeRegion: null as unknown as Region,
		previousRegion: null as unknown as Region,
		rootRegion: null as unknown as Region,

		awaitBoundary: null,

		suspendPeek: false,
		suspendPeekHit: false,

		refreshSignals: null,
		refreshInitialized: null,

		mountEffects: [],
		stashedEvents: [],
		stashedAnimations: [],
		runAnimations: null,
		startExits: null,
		measureMoves: null,

		hydrationNode: null,

		serverValues: null,
	} satisfies Context);

export default context;
