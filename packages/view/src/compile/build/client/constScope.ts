import type ForVar from "../../types/ForVar";
import type BuildStatus from "./BuildStatus";

/**
 * The loop variables and `@const` names in scope when each block started, so
 * the `@const` names a block declares go out of scope when it ends.
 */
const scopes = new WeakMap<object, ForVar[]>();

/** Starts a block (in `buildFragment`). */
export function openConstScope(block: object, status: BuildStatus): void {
	scopes.set(block, status.forVars);
}

/**
 * Ends a block (in `buildAddFragment`, after its effects, which read the
 * block's `@const` names, are emitted).
 */
export function closeConstScope(block: object, status: BuildStatus): void {
	const forVars = scopes.get(block);
	if (forVars !== undefined) {
		status.forVars = forVars;
		scopes.delete(block);
	}
}
