import type ControlNode from "../../types/nodes/ControlNode";
import Builder from "../../utils/Builder";
import isControlNode from "../../utils/isControlNode";
import isForBodyLeafSafe from "../../utils/isForBodyLeafSafe";
import isForBodyNoProxySafe from "../../utils/isForBodyNoProxySafe";
import { forVarsReassignedIn } from "../../utils/forVarsWrittenIn";
import forLoopVarNames from "../../utils/forLoopVarNames";
import forVarsReadDirectlyIn from "../../utils/forVarsReadDirectlyIn";
import nextVarName from "../utils/nextVarName";
import type BuildStatus from "./BuildStatus";
import addBuildError from "./addBuildError";
import addMappedText from "./addMappedText";
import addPopDevBoundary from "./addPopDevBoundary";
import addPushDevBoundary from "./addPushDevBoundary";
import buildAddFragment from "./buildAddFragment";
import buildFragment from "./buildFragment";
import buildNode from "./buildNode";
import { appendForVarBindings, appendForVarBindingsFor } from "./forVars";

export default function buildForNode(node: ControlNode, status: BuildStatus, b: Builder): void {
	const parentName = node.parentName!;
	const anchorName = node.varName ?? "null";

	node = node.children[0] as ControlNode;

	// Need to wrangle the declaration(s) out of the for loop and put them in data
	const forVarNames: string[] = forLoopVarNames(node.statement);

	const regionName = nextVarName("for_region", status);
	const listItemsName = nextVarName("new_items", status);
	const itemName = nextVarName("item", status);
	const beforeName = nextVarName("before", status);

	// Get the key node if it's been set
	let keyStatement = "";
	const key = node.children.find(
		(n) => n.type === "control" && (n as ControlNode).operation === "@key",
	) as ControlNode;
	if (key !== undefined) {
		let matches = key.statement.match(/^(\s*@*key\s*=\s*)(.+?)\s*;*\s*$/);
		if (matches) {
			key.span.start += matches[1].length;
			keyStatement = matches[2];
		}
	}

	// Detect "no-proxy safe" @for body: when none of the for-vars are ever
	// written inside the body, the per-item data bag doesn't need to be
	// wrapped in a shallow `$watch` Proxy. The compiler-emitted updateListItem
	// then compares each forVar's reference and re-runs the item's effects
	// manually (via t_rerun_region_effects) when one has actually changed.
	// Skips a Proxy + ProxyData + signals Map allocation per created row, and
	// a proxyGet trap per property read during every row effect run.
	const noWatch = isForBodyNoProxySafe(node.children, forVarNames);
	if (noWatch) {
		status.imports.add("t_rerun_region_effects");
	}

	// Loop variables are read-only: they resolve through per-scope shadow
	// bindings (see `forVarBindings`), and a bare write to the binding in the
	// body is a compile error. A `@for` extracts a *copy* of each element, so
	// writing the binding cannot update the source. Property writes
	// (`row.name = …`) are unaffected: they mutate the row object through the
	// shadowed reference. Report each offending binding once, at the loop
	// header.
	//
	// The hint deliberately avoids naming an exact source expression: the
	// loop may iterate anything (array, Map, Set, a materialised iterable, a
	// destructuring pattern), so there is no single `items[i] = …` form that
	// is correct in general.
	const reassignedForVars = forVarsReassignedIn(node.children, forVarNames);
	for (const name of reassignedForVars) {
		addBuildError(
			status,
			"loop_variable_assignment",
			`Cannot assign to loop variable "${name}": a @for loop variable is read-only. ` +
				`Assign to a property of the item (\`${name}.foo = …\`) instead, or mutate ` +
				`the source collection directly.`,
			node.span.start,
			node.span.end,
		);
	}

	// Single-loop-var specialization of the no-proxy path: when the body
	// binds exactly one loop variable, the per-row spec can store it
	// directly (`data: row`) instead of wrapping it (`data: { row }`). This
	// drops one object allocation per row on EVERY list update — a
	// `removeFirst` click on a 1000-row list allocates 999 `{ row }`
	// wrappers today, all to be GC'd moments later — and turns the
	// `updateListItem` per-field compare into a single reference check. The
	// body's loop-var access flips from `item.data.<var>.x` to `item.data.x`
	// (the shadow binding maps `<var>` to `item.data` rather than
	// `item.data.<var>`).
	const singleVar = noWatch && forVarNames.length === 1;

	// Detect "leaf-row safe" @for body: when the body has no nested control
	// statements (`@if`/`@for`/`@await`/…), the create callback can skip its
	// `pushRegion(item)` / `popRegion(oldRegion)` calls. `runListItems` has
	// already pushed the item onto the active region before calling
	// `create()`, and a leaf body never creates descendant regions that
	// would shift `context.activeRegion` away from the item — so the
	// push/pop in the callback is purely redundant. Saves two function calls
	// per row plus the `devContext.onRegionPushed`/`onRegionPopped`
	// invocations (~20000 calls saved on a 10k-row `runlots`).
	//
	// Every no-proxy-safe body is also leaf-safe (`isForBodyNoProxySafe`
	// gates on the same nested-control check), but the converse is not true
	// — a body that writes to a for-var can still be leaf-safe — so this is
	// an independent check.
	const leafRow = isForBodyLeafSafe(node.children);

	if (status.options.check === true) {
		buildCheckForNode(
			node,
			status,
			b,
			parentName,
			forVarNames,
			keyStatement,
			key,
			itemName,
			beforeName,
			leafRow,
		);
		return;
	}

	status.imports.add("t_region");
	status.imports.add("t_run_list");
	status.imports.add("ListItemSpec");

	b.append("");
	b.append("/* @for */");
	addPushDevBoundary("control", `@${node.statement}`, status, b);
	b.append(`
		let ${regionName} = t_region(${status.options.dev === true ? `"for"` : ""});
		t_run_list(
		${regionName},
		${parentName},
		${anchorName},
		${status.options.dev === true ? "function createNewItems() {" : "() => {"}
			let ${listItemsName}: ListItemSpec[] = [];`);
	// Loop vars from enclosing @for loops resolve through shadow bindings here,
	// so the loop header expression (and key expression below) see them. Only
	// bind the ones those expressions actually read.
	appendForVarBindings(b, status, `${node.statement}\n${keyStatement}`);

	addMappedText("", `${node.statement}`, " {", node.span, status, b);

	// Push a lightweight {key, data} spec per row. The reconciler reuses old
	// ListItems for survivors and only mounts fresh ones for genuinely new
	// keys, so a survivor costs only this 2-field allocation per update — no
	// full ListItem, no effects migration, no per-row chain re-link. When the
	// body is no-proxy safe and binds a single loop var, store it directly
	// (`data: row`) rather than wrapping it (`data: { row }`) so we skip the
	// per-row wrapper-object allocation entirely.
	const dataExpr = singleVar ? forVarNames[0] : `{ ${forVarNames.join(", ")} }`;
	if (key !== undefined) {
		// Emit the push on a single line, with the key expression mapped to
		// its source span. The key is read untracked ($peek): a key read
		// (`row.id`) must not subscribe the list effect to every row's key
		// property, or the whole list would re-run (and reallocate every
		// spec) whenever a row's key field mutates in place. Key changes are
		// picked up when the list re-runs for any other reason.
		status.imports.add("$peek");
		addMappedText(
			`${listItemsName}.push({ data: ${dataExpr}, key: $peek(() => `,
			`${keyStatement || "undefined"}`,
			") });",
			key.span,
			status,
			b,
		);
	} else {
		// No @key: omit the property entirely (the reconciler treats a
		// missing key the same as an undefined one)
		b.append(`${listItemsName}.push({ data: ${dataExpr} });`);
	}
	b.append(`}`);
	b.append(`return ${listItemsName};`);
	b.append(`},
		${status.options.dev === true ? `function createListItem(${itemName}, ${beforeName}) {` : `(${itemName}, ${beforeName}) => {`}`);

	let oldForVars = status.forVars;
	// The bit base for this loop's for-vars in `forVarMask`. Outer for-loops
	// (if any) occupy lower bit positions in `status.forVars`; this loop's
	// vars start at `oldForVars.length`. Captured before the body is built so
	// `forVarsReadIn` and `t_changed_mask` use the same index space.
	// (`@const` names in scope take no bit.)
	const forVarBitBase = oldForVars.filter((forVar) => !forVar.constant).length;
	status.forVars = [
		...oldForVars,
		// singleVar stores the loop var directly as `data`, so the body
		// reads it as `item.data`; otherwise it's wrapped as
		// `data: { <var> }` and the body reads `item.data.<var>`.
		...forVarNames.map((v) => ({
			name: v,
			path: singleVar ? `${itemName}.data` : `${itemName}.data.${v}`,
			shadow: true,
		})),
	];
	// Shadow-bind the read-only vars this row callback's directly-evaluated
	// code reads (component props, @const, &ref, …). Effects, handlers and
	// nested callbacks emitted inside get their own bindings as needed, so
	// binding every var here would leave lines nothing uses.
	appendForVarBindingsFor(b, status, forVarsReadDirectlyIn(node.children, status.forVars));
	buildForItem(node, status, b, parentName, beforeName, itemName, leafRow);
	status.forVars = oldForVars;

	b.append(`},
${status.options.dev === true ? "function updateListItem(t_old_item, t_new_item) {" : "(t_old_item, t_new_item) => {"}`);
	if (noWatch) {
		// Compare each forVar's reference. Only when one has actually changed
		// do we copy it across and re-run the item's effects. Unchanged rows
		// (the common case during a partial `update`) cost only the
		// reference-equality check — no allocation, no effect re-run.
		// singleVar collapses this to a single `data` reference check (the
		// loop var IS the data bag, no per-field walk).
		//
		// We OR the changed for-var positions into `t_changed_mask` (a
		// bitmask). Bit positions are offset by `forVarBitBase` to match
		// the indices `forVarsReadIn` used when annotating effects (which
		// iterates over the full `status.forVars`, including outer
		// loops). `t_rerun_region_effects` then uses each effect's
		// `forVarMask & changedMask` to skip unrelated effects.
		b.append(`let t_changed_mask = 0;`);
		if (singleVar) {
			const bit = 1 << forVarBitBase;
			b.append(
				`if (t_old_item.data !== t_new_item.data) {
					t_old_item.data = t_new_item.data;
					t_changed_mask = ${bit};
				}`,
			);
		} else {
			for (let i = 0; i < forVarNames.length; i++) {
				const varName = forVarNames[i];
				const bit = 1 << (forVarBitBase + i);
				b.append(
					`if (t_old_item.data.${varName} !== t_new_item.data.${varName}) {
						t_old_item.data.${varName} = t_new_item.data.${varName};
						t_changed_mask |= ${bit};
					}`,
				);
			}
		}
		b.append(`if (t_changed_mask) t_rerun_region_effects(t_old_item, t_changed_mask);`);
	} else {
		for (let varName of forVarNames) {
			b.append(`t_old_item.data.${varName} = t_new_item.data.${varName};`);
		}
	}
	b.append(`}${noWatch ? ",\ntrue" : ""}\n);`);

	addPopDevBoundary(status, b);

	b.append("");
}

/**
 * Builds a `@for` for type checking only (see `BuildOptions.check`): the loop
 * runs in place, with each row's body called inside it, so loop variables
 * keep the types of the iterable's items and narrowing from around the loop
 * carries into it.
 */
function buildCheckForNode(
	node: ControlNode,
	status: BuildStatus,
	b: Builder,
	parentName: string,
	forVarNames: string[],
	keyStatement: string,
	key: ControlNode | undefined,
	itemName: string,
	beforeName: string,
	leafRow: boolean,
) {
	b.append("");
	b.append("/* @for */");
	b.append("(() => {");
	addMappedText("", `${node.statement}`, " {", node.span, status, b);
	if (key !== undefined && keyStatement) {
		addMappedText("void (", keyStatement, ");", key.span, status, b);
	}
	b.append(`((${itemName}: any, ${beforeName}: Node | null) => {`);

	const oldForVars = status.forVars;
	status.forVars = [
		...oldForVars,
		...forVarNames.map((v) => ({ name: v, path: `${itemName}.data.${v}`, shadow: true })),
	];
	buildForItem(node, status, b, parentName, beforeName, itemName, leafRow);
	status.forVars = oldForVars;

	b.append("})(undefined, null);");
	b.append("}");
	b.append("})();");
	b.append("");
}

function buildForItem(
	node: ControlNode,
	status: BuildStatus,
	b: Builder,
	parentName: string,
	beforeName: string,
	itemName: string,
	leafRow: boolean,
) {
	const oldRegionName = nextVarName("old_region", status);

	// Leaf-row specialization: skip the per-item `pushRegion(item)` /
	// `popRegion(oldRegion)` calls. `runListItems` has already pushed the
	// item onto the active region (via `pushRegion(item, true)`) before
	// calling `create()`, and the leaf body never creates descendant regions
	// that would shift `context.activeRegion` away from the item — so the
	// push/pop here is purely redundant. The effect created by the body's
	// `$run` still lands on the right region (`context.activeRegion.effects`
	// === `item.effects`), and the chain bookkeeping in `runListItems`
	// (which uses `context.previousRegion` to link siblings) is unaffected.
	if (!leafRow) {
		status.imports.add("t_push_region");
		b.append(`let ${oldRegionName} = t_push_region(${itemName});`);
	}

	buildFragment(node, status, b, parentName, beforeName);

	status.fragmentStack.push({
		fragment: node.fragment!,
		path: "",
	});
	for (let child of node.children) {
		if (isControlNode(child) && child.operation === "@key") {
			continue;
		}
		buildNode(child, status, b, parentName, beforeName);
	}
	status.fragmentStack.pop();

	buildAddFragment(node, status, b, parentName, beforeName);

	if (!leafRow) {
		status.imports.add("t_pop_region");
		b.append(`t_pop_region(${oldRegionName});`);
	}
}
