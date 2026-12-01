import buildClasses from "../render/buildClasses";
import buildStyles from "../render/buildStyles";
import { urlAttributeValue } from "../render/urlAttributes";
import { escapeAttribute } from "./escape";

/**
 * Server counterpart of `render/spreadAttributes`: builds the attributes in a
 * spread (`<div {...attrs}>`) as a string to interpolate into a tag (compiled
 * as `t_spread`). Names the element sets explicitly, event handlers and other
 * functions are skipped.
 *
 * @param values The object being spread
 * @param explicit The names of the attributes the element sets itself
 * @param scope The element's scoped-style class, which is added to the
 *   spread's class (or written alone when it has none)
 */
export default function spreadServerAttributes(
	values: Record<string, any> | null | undefined,
	explicit: string[],
	scope?: string,
): string {
	const attributes: string[] = [];
	let hasClass = false;
	if (values != null) {
		for (const [name, value] of Object.entries(values)) {
			if (explicit.includes(name)) continue;
			if (typeof value === "function" || typeof value === "symbol") continue;
			if (value == null || value === false) continue;
			if (name === "class") {
				hasClass = true;
				const classes = buildClasses(value, scope);
				if (classes !== "") attributes.push(`class="${escapeAttribute(classes)}"`);
			} else if (name === "style") {
				const styles = buildStyles(value);
				if (styles !== "") attributes.push(`style="${escapeAttribute(styles)}"`);
			} else if (value === true) {
				attributes.push(name);
			} else {
				attributes.push(`${name}="${escapeAttribute(urlAttributeValue(name, value))}"`);
			}
		}
	}
	if (!hasClass && scope !== undefined) {
		attributes.push(`class="${scope}"`);
	}
	return attributes.join(" ");
}
