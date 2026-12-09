import type ControlNode from "../../types/nodes/ControlNode";
import Builder from "../../utils/Builder";
import nextVarName from "../utils/nextVarName";
import { closeControl, openControl } from "./checkCallbacks";
import type BuildStatus from "./BuildStatus";
import buildAddFragment from "./buildAddFragment";
import buildFragment from "./buildFragment";
import buildNode from "./buildNode";
import { appendForVarBindings, controlHeaders } from "./forVars";

// TODO: validate the @replace control node's statement/children shape
export default function buildReplaceNode(node: ControlNode, status: BuildStatus, b: Builder): void {
	const replaceAnchorName = node.varName!;
	const replaceParentName = node.parentName || replaceAnchorName + ".parentNode";
	const replaceRegionName = nextVarName("replace_region", status);
	const replaceKeyName = nextVarName("replace_key", status);
	const replaceIndexName = nextVarName("replace_index", status);

	// The caller passes the @replace group; its first child holds the statement
	node = node.children[0] as ControlNode;

	status.imports.add("t_region");
	status.imports.add("t_run_control");
	status.imports.add("t_run_branch");
	status.imports.add("t_pop_region");

	b.append("");
	b.append(`
	/* @replace */
	const ${replaceRegionName} = t_region(${status.options.dev === true ? `"replace"` : ""});
	let ${replaceKeyName}: unknown;
	let ${replaceIndexName} = -1;
	${openControl(`t_run_control(${replaceRegionName}, ${replaceAnchorName}, `, status, "t_before")}`);
	appendForVarBindings(b, status, undefined, controlHeaders(node));

	buildReplaceBranch(
		node,
		status,
		b,
		replaceParentName,
		replaceRegionName,
		replaceKeyName,
		replaceIndexName,
	);

	b.append(closeControl(status.options.dev === true ? ', "replace"' : "", status, "t_before"));
	b.append("");
}

function buildReplaceBranch(
	node: ControlNode,
	status: BuildStatus,
	b: Builder,
	parentName: string,
	regionName: string,
	keyName: string,
	indexName: string,
) {
	// The block re-renders only when its value changes. The control also
	// re-runs for anything its content reads while rendering (a component's
	// setup, a keyed row's loop variable, …), and re-rendering then would
	// recreate elements in place, losing their focus and state. A changed
	// value flips the branch index (0 ↔ 1), so the branch call clears and
	// re-renders; an unchanged one returns null and the block is kept.
	b.append(`
	const t_replace_value = (${node.statement});
	const t_replace_old_index = ${indexName};
	if (t_replace_old_index === -1 || !Object.is(t_replace_value, ${keyName})) {
		${keyName} = t_replace_value;
		${indexName} = t_replace_old_index === 0 ? 1 : 0;
	}`);

	// The branch call creates and pushes the branch region itself, returning
	// the region to pop
	b.append(
		`const t_old_region = t_run_branch(${regionName}, t_replace_old_index, ${indexName}${
			status.options.dev === true ? `, "replace_branch"` : ""
		});`,
	);
	b.append("if (t_old_region === null) return;");

	buildFragment(node, status, b, parentName, "t_before");

	status.fragmentStack.push({
		fragment: node.fragment,
		path: "",
	});
	for (let child of node.children) {
		buildNode(child, status, b, parentName, "t_before");
	}
	status.fragmentStack.pop();

	buildAddFragment(node, status, b, parentName, "t_before");

	b.append("t_pop_region(t_old_region);");
}
