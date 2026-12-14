import { cleanup } from "./render.ts";

export { render, cleanup } from "./render.ts";
export type { BoundQueries, RenderOptions, RenderResult, SlotContent } from "./render.ts";
export { deferred } from "./deferred.ts";
export type { Deferred } from "./deferred.ts";

// Testing Library's queries, events and helpers, so that tests need only one import
export * from "@testing-library/dom";

// Clean up after each test when the test framework exposes `afterEach` as a
// global (Vitest with `globals: true`, Jest, Mocha). Otherwise, import
// `@torpor/testing/vitest`, or call `cleanup` yourself
const g = globalThis as any;
if (typeof g.afterEach === "function" && !g.process?.env?.TORPOR_SKIP_AUTO_CLEANUP) {
	g.afterEach(() => {
		cleanup();
	});
}
