import type TextNode from "../../types/nodes/TextNode";
import type BuildStatus from "./BuildStatus";
import reactiveText from "./reactiveText";
import stashRunWithOffsets from "./stashRunWithOffsets";

export default function buildTextNode(node: TextNode, status: BuildStatus): void {
	// Raw-text content is emitted verbatim in the fragment's template text
	if (node.raw) return;

	let fragment = status.fragmentStack.at(-1)?.fragment;
	if (!fragment) return; // probably in @head...

	let content = node.content || "";

	if (!status.preserveWhitespace) {
		// Replace all spaces with a single space, both to save space and to remove
		// newlines from generated JS strings
		content = content.replaceAll(/\s+/g, " ");
	}

	let { code: textContent, count: reactiveCount, offsets, lengths } = reactiveText(content);

	// Only need to build if there is any reactive content, otherwise the plain
	// text content will be output in fragment text
	if (reactiveCount) {
		let offsetChange = 0;
		if (reactiveCount === 1 && content.startsWith("{") && content.endsWith("}")) {
			textContent = textContent.substring(2, textContent.length - 1);
			offsetChange = -2;
		} else {
			textContent = `\`${textContent}\``;
			offsetChange = 1;
		}

		status.imports.add("t_fmt");
		offsets.map((_, i) => (offsets[i] += offsetChange));

		stashRunWithOffsets(
			fragment,
			`${node.varName}.textContent = `,
			textContent,
			";",
			node.spans,
			offsets,
			lengths,
			status,
		);
	}
}
