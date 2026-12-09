import type ControlNode from "../../types/nodes/ControlNode";
import type ElementNode from "../../types/nodes/ElementNode";
import type Fragment from "../../types/nodes/Fragment";
import type RootNode from "../../types/nodes/RootNode";
import Builder from "../../utils/Builder";
import type BuildStatus from "./BuildStatus";
import addMappedTextWithOffsets from "./addMappedTextWithOffsets";
import { closeConstScope } from "./constScope";
import { appendForVarBindings } from "./forVars";

export default function buildAddFragment(
	node: RootNode | ControlNode | ElementNode,
	status: BuildStatus,
	b: Builder,
	parentName: string,
	anchorName: string,
): void {
	try {
		buildAddFragmentScope(node, status, b, parentName, anchorName);
	} finally {
		closeConstScope(node, status);
	}
}

function buildAddFragmentScope(
	node: RootNode | ControlNode | ElementNode,
	status: BuildStatus,
	b: Builder,
	parentName: string,
	anchorName: string,
): void {
	if (node.fragment) {
		const fragment = node.fragment;
		const fragmentName = `t_fragment_${fragment.number}`;
		// The fragment's effects share as few `$run`s as possible, as each
		// one costs memory and set-up time (in every row of a list). But a
		// shared effect re-runs all of its bindings when any one of their
		// dependencies changes, so bindings that read `$` state (e.g. a row's
		// `class={{ danger: $state.selected === row.id }}`) get their own
		// effect, apart from the ones that only read loop vars and locals:
		// changing the selection then re-runs only the class bindings, not
		// every row's text too. The effects keep their order, as the order
		// attributes are set in can matter (e.g. an input's `max` before its
		// `value`).
		for (let effects of groupEffects(fragment.effects)) {
			buildFragmentEffect(effects, status, b);
		}
		if (fragment.singleRootElement) {
			// Single-root-element fast path: the cloned element is both the
			// fragment and the end node, so `t_add_element(node, parent,
			// before)` replaces `t_add_fragment(fragment, parent, before,
			// endNode)`. Saves the `firstChild` / `lastChild` reads and the
			// `DocumentFragment`-aware branches inside `t_add_fragment`.
			// (`t_add_element` also advances the hydration cursor past the
			// node when hydrating.)
			status.imports.add("t_add_element");
			b.append(
				`t_add_element(${fragment.endVarName ?? fragmentName}, ${parentName}, ${anchorName});`,
			);
		} else {
			status.imports.add("t_add_fragment");
			let params = [fragmentName, parentName, anchorName];
			if (fragment.endVarName) {
				params.push(fragment.endVarName);
			}
			// Pass the root node so `addFragment` can restore the active
			// region's `startNode` during hydration. Child component rendering
			// (via `addElement`) overwrites `startNode` before `addFragment`
			// runs; without this, the region's bounds are wrong and slot
			// reuse clears the wrong parent.
			if (fragment.endVarName && fragment.rootVarName) {
				params.push(fragment.rootVarName);
			}
			b.append(`t_add_fragment(${params.join(", ")});`);
			// (`t_add_fragment` advances the hydration cursor past the end
			// node when hydrating)
		}
	}
}

type FragmentEffect = Fragment["effects"][number];

/** Matches a `$`-prefixed name (e.g. `$state`, `$props`), but not a property. */
const stateNameRegex = /(?:^|[^\w$.])\$[A-Za-z_]\w*/;

/**
 * Groups effects in order into those that can share a `$run`: each effect that
 * reads `$` state on its own, and runs of the others together.
 */
function groupEffects(effects: FragmentEffect[]): FragmentEffect[][] {
	const groups: FragmentEffect[][] = [];
	let others: FragmentEffect[] | undefined;
	for (let effect of effects) {
		if (stateNameRegex.test(effect.functionBody)) {
			groups.push([effect]);
			others = undefined;
		} else if (others) {
			others.push(effect);
		} else {
			others = [effect];
			groups.push(others);
		}
	}
	return groups;
}

/** Emits a `$run` for some of a fragment's effects. */
function buildFragmentEffect(effects: FragmentEffect[], status: BuildStatus, b: Builder): void {
	if (effects.length === 0) return;
	// A check build calls the effect in place (see BuildOptions.check)
	const check = status.options.check === true;
	if (!check) status.imports.add("$run");
	// Union the forVarMask of every effect sharing this `$run`, so the run's
	// forVarMask is the bitwise OR of its constituents'.
	let forVarMask: number | undefined;
	for (let effect of effects) {
		if (effect.forVarMask !== undefined) {
			if (forVarMask === undefined) forVarMask = 0;
			forVarMask |= effect.forVarMask;
		}
	}
	let trailing = "";
	if (forVarMask !== undefined) {
		trailing = `, undefined, { forVarMask: ${forVarMask} }`;
	}
	b.append(check ? "(() => {" : "$run(() => {");
	// Shadow-bind only the loop vars these effects read, so their references
	// resolve lexically instead of being textually substituted.
	appendForVarBindings(b, status, effects.map((e) => e.functionBody).join("\n"));
	if (status.options.mapped === true) {
		for (let effect of effects) {
			addMappedTextWithOffsets(
				"",
				effect.functionBody,
				"",
				effect.spans,
				effect.offsets,
				effect.lengths,
				status,
				b,
			);
		}
	} else {
		b.append(effects.map((e) => e.functionBody).join("\n"));
	}
	b.append(
		check
			? "})();"
			: `}${status.options.dev === true ? `, "setAttributes"${trailing}` : trailing});`,
	);
}
