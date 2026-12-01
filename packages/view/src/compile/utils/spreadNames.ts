import type ElementNode from "../types/nodes/ElementNode";

/** Whether an attribute is a spread (`{...attrs}`). */
export function isSpreadAttribute(name: string): boolean {
	return name.startsWith("...");
}

/**
 * The names an element or component sets explicitly, as a JS array literal,
 * which its spreads skip so that explicit attributes win.
 */
export function explicitNames(node: ElementNode): string {
	const names = new Set<string>();
	for (const { name } of node.attributes) {
		if (isSpreadAttribute(name) || name === "self" || name === "&ref") continue;
		if (name === "&group") names.add("checked");
		else names.add(name.startsWith("&") ? name.substring(1) : name);
	}
	return JSON.stringify(Array.from(names));
}
