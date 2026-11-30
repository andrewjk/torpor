import type BuildStatus from "./BuildStatus";

/**
 * Helpers for the callbacks that control blocks (`@if`, `@switch`, `@await`,
 * …) pass to their runtime functions. A check build (`BuildOptions.check`)
 * calls each callback in place instead, as an immediately-invoked function,
 * because TypeScript carries narrowing into those but not into callbacks
 * passed elsewhere: `@if ($props.user) { {$props.user.name} }` then type
 * checks as it reads.
 */

/** The callback's parameters: the insertion point, except in the head. */
function controlParams(status: BuildStatus): string {
	return status.inHead ? "" : "t_before";
}

/** The arguments a check build calls a callback with, matching its parameters. */
function controlArgs(params: string): string {
	return params
		.split(",")
		.map((p) => p.trim())
		.filter((p) => p !== "")
		.map((p) => (p === "t_before" ? "null as Node | null" : "undefined as any"))
		.join(", ");
}

/**
 * Opens a control block's callback.
 *
 * @param call The runtime call up to the callback, e.g. `t_run_control(region, anchor, `
 * @param params The callback's parameters, by default `t_before` (or none in the head)
 */
export function openControl(
	call: string,
	status: BuildStatus,
	params: string = controlParams(status),
): string {
	return status.options.check === true ? `((${params}) => {` : `${call}(${params}) => {`;
}

/**
 * Closes a control block's callback and opens the next one, for runtime
 * calls that take several (e.g. `@await`'s content and `@with` branches).
 */
export function nextControl(
	status: BuildStatus,
	params: string = controlParams(status),
	previousParams: string = controlParams(status),
): string {
	return status.options.check === true
		? `})(${controlArgs(previousParams)});\n((${params}) => {`
		: `}, (${params}) => {`;
}

/**
 * Closes a control block's last callback, and the runtime call.
 *
 * @param trailing The runtime call's remaining arguments, e.g. `, "runIf"`
 * @param params The callback's parameters, to call it with in a check build
 */
export function closeControl(
	trailing: string,
	status: BuildStatus,
	params: string = controlParams(status),
): string {
	return status.options.check === true ? `})(${controlArgs(params)});` : `}${trailing});`;
}
