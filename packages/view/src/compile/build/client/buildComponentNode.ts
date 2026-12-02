import { explicitNames, isSpreadAttribute } from "../../utils/spreadNames";
import type SourceSpan from "../../types/SourceSpan";
import type ElementNode from "../../types/nodes/ElementNode";
import Builder from "../../utils/Builder";
import bindingTarget from "../../utils/bindingTarget";
import fillUsesContext from "../../utils/fillUsesContext";
import isSpecialNode from "../../utils/isSpecialNode";
import propKey from "../../utils/propKey";
import trimQuotes from "../../utils/trimQuotes";
import nextVarName from "../utils/nextVarName";
import type BuildStatus from "./BuildStatus";
import addMappedText from "./addMappedText";
import addMappedTextWithOffsets from "./addMappedTextWithOffsets";
import buildAddFragment from "./buildAddFragment";
import buildFragment from "./buildFragment";
import buildNode from "./buildNode";
import buildRun from "./buildRun";
import getAttributeOffsets from "./getAttributeOffsets";

export default function buildComponentNode(
	node: ElementNode,
	status: BuildStatus,
	b: Builder,
	root = false,
): void {
	b.append("");
	b.append("/* @component */");

	// TODO: map params to props

	// A `$slots={…}` attribute forwards slots (e.g. the component's own
	// `$slots`) to the child, under any fills written inside its tag
	const forwardAttribute = node.attributes.find((a) => a.name === "$slots" && a.value != null);
	const attributes = node.attributes.filter((a) => a.name !== "$slots");

	// Props
	const componentHasProps = attributes.length || root;
	// A component used with no attributes still gets a props object, as its
	// `$props` type says it always has one
	const propsName = componentHasProps ? nextVarName("props", status) : "{}";
	if (componentHasProps) {
		// NOTE: The $props object is wrapped in a proxy so that components can
		// be updated if they refer to a $props.property in e.g. an element's
		// attribute
		// TODO: default props etc
		status.imports.add("$watch");

		// Gather props, runs and binding runs, and set them all at once
		let props: {
			name: string;
			// Text to be ignored in the mapping e.g. `t_class(`
			preText?: string;
			value: string;
			// Text to be ignored in the mapping e.g. `)`
			postText?: string;
			spans: SourceSpan[];
			offsets?: number[];
			lengths?: number[];
		}[] = [];
		let runs: string[] = [];
		let bindingRuns: string[] = [];

		let spreadIndex = 0;
		const spreads: typeof props = [];

		for (let { name, value, reactive, fullyReactive, span } of attributes) {
			if (value != null && isSpreadAttribute(name)) {
				// Spreads go first in the props object, so that explicit props
				// win, and a run keeps the spread's keys up to date
				spreads.push({ name: "", value, spans: [span] });
				status.imports.add("t_spread_props");
				runs.push(
					`t_spread_props(${propsName}, ${value.substring(3)}, ${explicitNames(node)}, ${spreadIndex++});`,
				);
			} else if (name === "self" && node.tagName === "@component") {
				// Ignore this special attribute
			} else if (value != null && fullyReactive) {
				if (name.startsWith("&")) {
					// It's a bound property
					// Add two $runs -- one to update the props, and one to update the value
					// The component author will need to make sure $props.x is updated
					// TODO: Maybe allow adding a Bindable<T> type to the $props interface??
					// e.g. Component($props: { text: Bindable<string> })
					name = name.substring(1);
					props.push({
						name,
						value,
						spans: [span],
					});
					runs.push(`${propsName}["${name}"] = ${value};`);
					bindingRuns.push(bindingTarget(value, `${propsName}["${name}"]`, name, status.imports));
				} else if (name === "class") {
					if (node.scopeStyles) {
						value = `[${value}, "torp-${status.styleHash}"]`;
					}
					props.push({
						name,
						value,
						spans: [span],
					});
					runs.push(`${propsName}["${name}"] = ${value};`);
				} else if (name === "style") {
					props.push({
						name,
						value,
						spans: [span],
					});
					runs.push(`${propsName}["${name}"] = ${value};`);
				} else {
					props.push({
						name,
						value,
						spans: [span],
					});
					runs.push(`${propsName}["${name}"] = ${value};`);
				}
			} else if (value != null && reactive) {
				const { newValue, spans, offsets, lengths } = getAttributeOffsets(value, span);
				value = newValue;
				if (name === "class") {
					if (node.scopeStyles) {
						value = `[${value}, "torp-${status.styleHash}"]`;
					}
					props.push({ name, value, spans, offsets, lengths });
					runs.push(`${propsName}["${name}"] = ${value};`);
				} else if (name === "style") {
					props.push({ name, value, spans, offsets, lengths });
					runs.push(`${propsName}["${name}"] = ${value};`);
				} else {
					props.push({ name, value, spans, offsets, lengths });
					runs.push(`${propsName}["${name}"] = ${value};`);
				}
			} else if (value != null) {
				if (name === "class" && node.scopeStyles) {
					value = `"${trimQuotes(value)} torp-${status.styleHash}"`;
				}
				props.push({
					name,
					value,
					// Set non-reactive props with `as const` so that typescript
					// won't complain when passing e.g. strings to string unions
					postText: " as const",
					spans: [span],
				});
			} else {
				props.push({
					name,
					value: "true",
					spans: [span],
				});
			}
		}

		props.unshift(...spreads);

		// Set the props, runs and binding runs that we gathered
		b.append(`let ${propsName} = $watch({`);
		for (let p of props) {
			let value = p.value;
			p.preText ??= "";
			p.postText ??= "";
			const key = p.name ? `${propKey(p.name)}: ` : "";
			if (p.spans.length === 1) {
				addMappedText(key + p.preText, value, p.postText + ",", p.spans[0], status, b);
			} else {
				addMappedTextWithOffsets(
					key + p.preText,
					value,
					p.postText + ",",
					p.spans,
					p.offsets!,
					p.lengths!,
					status,
					b,
				);
			}
		}
		b.append("});");
		// TODO: Map these things:
		if (runs.length) {
			buildRun("setProps", runs.join("\n"), status, b);
		}
		if (bindingRuns.length) {
			buildRun("setBindings", bindingRuns.join("\n"), status, b);
		}

		// PERF: Does this have much of an impact??
		if (root) {
			status.imports.add("$run");
			b.append(`
			if ($props) {
				const propNames = [${status.props.map((p) => `'${p}'`).join(", ")}];
				for (let name of Object.keys($props)) {
					if (!name.startsWith("$") && !propNames.includes(name)) {
						$run(() => ${propsName}[name] = $props[name]);
					}
				}
			}`);
		}
	}

	// Slots
	const componentHasSlots = node.children.length || forwardAttribute;
	const slotsName = componentHasSlots ? nextVarName("slots", status) : "undefined";
	if (componentHasSlots) {
		if (forwardAttribute) {
			addMappedText(
				`const ${slotsName}: Record<string, SlotRender> = { ...(`,
				forwardAttribute.value!,
				") };",
				forwardAttribute.span,
				status,
				b,
			);
		} else {
			b.append(`const ${slotsName}: Record<string, SlotRender> = {};`);
		}
		for (let slot of node.children) {
			if (isSpecialNode(slot) && (slot.tagName === "fill" || slot.tagName === "filldef")) {
				const nameAttribute = slot.attributes.find((a) => a.name === "name");
				const slotName = nameAttribute?.value ? trimQuotes(nameAttribute.value) : "_";
				// The params are the same as a server slot's, followed by where
				// to render, which is made definite inside
				const slotParams = [
					// NOTE: The $slot param is only declared with its real name
					// when the fill reads it (hasSlotProps), otherwise it would
					// be reported as unused
					slot.hasSlotProps
						? "$slot: Record<PropertyKey, any>"
						: "_$slot?: Record<PropertyKey, any>",
					// NOTE: Same treatment for $context — only declared with its
					// real name when the fill forwards it (renders a component
					// or slot) or reads it directly, otherwise it would be
					// reported as unused
					fillUsesContext(slot)
						? "$context?: Record<PropertyKey, any>"
						: "_$context?: Record<PropertyKey, any>",
					"$sparent?: ParentNode",
					"$sanchor?: Node | null",
				];
				// NOTE: The @ts-ignore suppresses the assignability error from
				// the required $slot param, which is not compatible with the
				// optional $slot param of the SlotRender type
				// A check build calls the fill in place, so that narrowing
				// from around the component carries into it (see
				// checkCallbacks.ts)
				const check = status.options.check === true;
				b.append(
					check
						? `((\n${slotParams.join(",\n")}\n) => {`
						: `${slot.hasSlotProps ? "// @ts-ignore\n" : ""}${slotsName}["${slotName}"] = (\n${slotParams.join(",\n")}\n) => {`,
				);

				b.append(`$sparent = $sparent!;`);
				b.append(`$sanchor = $sanchor ?? null;`);

				buildFragment(slot, status, b, "$sparent", "$sanchor");

				status.fragmentStack.push({
					fragment: slot.fragment,
					path: "",
				});
				for (let child of slot.children) {
					buildNode(child, status, b, "$sparent", "$sanchor");
				}
				status.fragmentStack.pop();

				buildAddFragment(slot, status, b, "$sparent", "$sanchor");

				b.append(check ? "})({}, undefined, null!, null);" : `}`);
			}
		}
	}

	// Render the component
	const compParentName = node.parentName;
	const compAnchorName = node.varName;
	const renderParams = `${propsName}, $context, ${slotsName}, ${compParentName}, ${compAnchorName}`;

	let componentName = node.tagName;
	if (componentName === "t_portal") {
		status.imports.add("t_portal");
	}
	if (componentName === "@component") {
		let selfAttribute = node.attributes.find((a) => a.name === "self");
		if (selfAttribute && selfAttribute.value && selfAttribute.fullyReactive) {
			componentName = selfAttribute.value;
		}
	}

	// TODO: Map the params properly, either by checking for things ourselves,
	// or better checking for $props being undefined in components
	//addMappedText("", componentName, `(${renderParams});`, node.span, status, b);
	addMappedText("", `${componentName}(${renderParams})`, ";", node.span, status, b);

	b.append("");
}
