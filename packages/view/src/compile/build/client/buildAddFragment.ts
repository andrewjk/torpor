import type ControlNode from "../../types/nodes/ControlNode";
import type ElementNode from "../../types/nodes/ElementNode";
import type RootNode from "../../types/nodes/RootNode";
import Builder from "../../utils/Builder";
import type BuildStatus from "./BuildStatus";
import addMappedTextWithOffsets from "./addMappedTextWithOffsets";
import { appendForVarBindings } from "./forVars";

export default function buildAddFragment(
	node: RootNode | ControlNode | ElementNode,
	status: BuildStatus,
	b: Builder,
	parentName: string,
	anchorName: string,
): void {
	if (node.fragment) {
		const fragment = node.fragment;
		const fragmentName = `t_fragment_${fragment.number}`;
		if (fragment.effects.length > 0) {
			// A check build calls the effect in place (see BuildOptions.check)
			const check = status.options.check === true;
			if (!check) status.imports.add("$run");
			// Union the forVarMask of every stashed effect in this fragment —
			// they all share a single `$run`, so the run's forVarMask is the
			// bitwise OR of its constituents'.
			let forVarMask: number | undefined;
			for (let effect of fragment.effects) {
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
			// Shadow-bind only the loop vars this fragment's effects read, so
			// their references resolve lexically instead of being textually
			// substituted.
			appendForVarBindings(b, status, fragment.effects.map((e) => e.functionBody).join("\n"));
			if (status.options.mapped === true) {
				for (let effect of fragment.effects) {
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
				b.append(fragment.effects.map((e) => e.functionBody).join("\n"));
			}
			b.append(
				check
					? "})();"
					: `}${status.options.dev === true ? `, "setAttributes"${trailing}` : trailing});`,
			);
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
