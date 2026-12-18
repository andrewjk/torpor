import { AUTO_CLOSEABLE } from "../../utils/slotAutoClose";
import {
	ANCHOR_COMMENT,
	HYDRATION_END_COMMENT,
	HYDRATION_START_COMMENT,
} from "../../types/comments";
import type ElementNode from "../../types/nodes/ElementNode";
import Builder from "../../utils/Builder";
import isSpecialNode from "../../utils/isSpecialNode";
import trimQuotes from "../../utils/trimQuotes";
import nextVarName from "../utils/nextVarName";
import appendAwait from "./appendAwait";
import type BuildServerStatus from "./BuildServerStatus";
import buildServerNode from "./buildServerNode";
import flushOutput from "./flushOutput";

export default function buildServerSlotNode(
	node: ElementNode,
	status: BuildServerStatus,
	b: Builder,
): void {
	// Surround the entire control statement with bracketed comments, so that we
	// can skip to the end to set the anchor node when hydrating
	status.output += HYDRATION_START_COMMENT;

	flushOutput(status, b);

	// If there's a slot, build that, otherwise build the default nodes
	let slotName = node.attributes.find((a) => a.name === "name")?.value;
	slotName = slotName ? trimQuotes(slotName) : "_";

	// Slot props
	const propsName = nextVarName("slot_props", status);
	const slotAttributes = node.attributes.filter((a) => a.name !== "name");
	const slotHasProps = slotAttributes.length;
	if (slotHasProps) {
		// TODO: defaults etc props
		b.append(`const ${propsName}: any = {};`);
		for (let { name, value } of slotAttributes) {
			if (value != null) {
				b.append(`${propsName}["${name}"] = ${value};`);
			} else {
				b.append(`${propsName}["${name}"] = true;`);
			}
		}
	}

	// When the slot sits inside a wrapper the HTML parser can auto-close
	// (li, p, table parts, ...), guard the fill content: a fill starting
	// with a tag that implies the wrapper's end re-nests the region and
	// breaks hydration
	const closeTags = status.elementStack.filter((tag) => AUTO_CLOSEABLE.has(tag));

	b.append(`if ($slots && $slots["${slotName}"]) {`);
	// Slot fills are async (they may contain an @await boundary), so await
	// the string they resolve to
	const slotResult = nextVarName("slot", status);
	appendAwait(
		slotResult,
		`$slots["${slotName}"](${slotHasProps ? propsName : "undefined"}, $context)`,
		status,
		b,
	);
	if (closeTags.length > 0) {
		status.imports.add("t_slot_guard");
		b.append(
			`${status.inHead ? "t_head" : "t_body"} += t_slot_guard([${closeTags.map((tag) => `"${tag}"`).join(", ")}], ${slotResult}, "${slotName}");`,
		);
	} else {
		b.append(`${status.inHead ? "t_head" : "t_body"} += ${slotResult};`);
	}

	// TODO: Not if there's only a single space node -- maybe check in parse
	const fill = node.children.find(
		(c) => isSpecialNode(c) && (c.tagName === "fill" || c.tagName === "filldef"),
	);
	if (fill && isSpecialNode(fill) && fill.children.length) {
		b.append(`} else {`);

		for (let child of fill.children) {
			buildServerNode(child, status, b);
		}

		flushOutput(status, b);
	}

	b.append(`}`);

	// End the control statement
	status.output += HYDRATION_END_COMMENT;

	// Add the anchor node
	status.output += ANCHOR_COMMENT;
}
