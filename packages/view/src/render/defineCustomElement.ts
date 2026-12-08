import type Component from "../types/Component";
import type CustomElementOptions from "../types/CustomElementOptions";
import type CustomElementPropType from "../types/CustomElementPropType";
import type SlotRender from "../types/SlotRender";
import $watch from "../watch/$watch";
import mount from "./mount";
import unmount from "./unmount";

/**
 * Registers a component as a custom element (a web component), so that pages
 * which don't use Torpor can use it with a plain tag.
 *
 * Declared props are read from attributes (`max-count="5"` sets `maxCount`)
 * and can be set as properties (`el.maxCount = 5`), which also take objects
 * and functions. Children become the component's slots: those with a `slot`
 * attribute fill the named slot, the rest fill the default slot. They are read
 * when the element is first connected.
 *
 * The component renders into the element itself (light DOM) by default, so
 * its scoped styles, and those of the components it uses, apply as usual.
 * With `shadow`, it renders into a shadow root instead: page styles don't
 * reach it, so give it its CSS with `styles`, and slots become native
 * `<slot>` elements.
 *
 * @param name The tag name, which must contain a hyphen (e.g. `my-counter`)
 * @param component The component to render
 * @param options Its props, events, shadow root and styles
 * @returns The element class, which has been registered with
 *   `customElements.define` (unless the name was already taken)
 */
export default function defineCustomElement(
	name: string,
	component: Component,
	options: CustomElementOptions = {},
): CustomElementConstructor {
	const existing = customElements.get(name);
	if (existing !== undefined) {
		// Re-running the module (e.g. in HMR) can't redefine the element
		return existing;
	}

	const propTypes = normalizeProps(options.props);
	const propNames = Object.keys(propTypes);
	const attributeNames = new Map<string, string>(
		propNames.map((prop) => [toAttributeName(prop), prop]),
	);
	const events = options.events ?? [];

	class TorporElement extends HTMLElement {
		static observedAttributes: string[] = [...attributeNames.keys()];

		static {
			for (const prop of propNames) {
				Object.defineProperty(this.prototype, prop, {
					get(this: TorporElement) {
						return this.#props[prop];
					},
					set(this: TorporElement, value: unknown) {
						this.#props[prop] = value;
					},
					configurable: true,
					enumerable: true,
				});
			}
		}

		#props: Record<string, any>;
		#slots: Record<string, SlotRender> | undefined;
		#root: ParentNode | null = null;
		#mounted = false;
		#pendingUnmount = false;

		constructor() {
			super();

			const props: Record<string, any> = {};
			for (const prop of propNames) {
				props[prop] = undefined;
			}
			for (const event of events) {
				props["on" + event] = (detail?: unknown) => {
					this.dispatchEvent(new CustomEvent(event, { detail, bubbles: true, composed: true }));
				};
			}
			this.#props = $watch(props);

			// Properties set before the element was upgraded are own properties
			// that hide our accessors: move them into the props
			for (const prop of propNames) {
				if (Object.hasOwn(this, prop)) {
					const value = (this as any)[prop];
					delete (this as any)[prop];
					this.#props[prop] = value;
				}
			}
		}

		attributeChangedCallback(attribute: string, _old: string | null, value: string | null) {
			const prop = attributeNames.get(attribute)!;
			this.#props[prop] = convert(propTypes[prop], value);
		}

		connectedCallback() {
			if (this.#pendingUnmount) {
				// Moved within the document: keep what's rendered
				this.#pendingUnmount = false;
				return;
			}
			if (this.#mounted) return;

			// An element defined before it was parsed is connected before its
			// children are: wait for them
			if (this.ownerDocument.readyState === "loading") {
				this.ownerDocument.addEventListener(
					"DOMContentLoaded",
					() => {
						if (this.isConnected && !this.#mounted) this.#mount();
					},
					{ once: true },
				);
				return;
			}

			this.#mount();
		}

		disconnectedCallback() {
			if (!this.#mounted) return;

			// Wait a tick in case the element is being moved rather than removed
			this.#pendingUnmount = true;
			queueMicrotask(() => {
				if (!this.#pendingUnmount) return;
				this.#pendingUnmount = false;
				this.#mounted = false;
				unmount(this.#root!);
			});
		}

		#mount() {
			if (this.#root === null) {
				if (options.shadow) {
					const init: ShadowRootInit = options.shadow === true ? { mode: "open" } : options.shadow;
					const shadow = this.shadowRoot ?? this.attachShadow(init);
					if (options.styles !== undefined) {
						adoptStyles(shadow, options.styles);
					}
					this.#slots = nativeSlots(this);
					this.#root = shadow;
				} else {
					this.#slots = movedSlots(this);
					this.#root = this;
				}
			}

			this.#mounted = true;
			mount(this.#root, component, this.#props, this.#slots, options.context);
		}
	}

	customElements.define(name, TorporElement);

	return TorporElement;
}

function normalizeProps(
	props: CustomElementOptions["props"],
): Record<string, CustomElementPropType | undefined> {
	if (props === undefined) return {};
	if (Array.isArray(props)) {
		return Object.fromEntries(props.map((prop) => [prop, String]));
	}
	return props;
}

function toAttributeName(prop: string): string {
	return prop.replace(/[A-Z]/g, (char) => "-" + char.toLowerCase());
}

function convert(type: CustomElementPropType | undefined, value: string | null): unknown {
	if (type === Boolean) {
		return value !== null && value !== "false";
	}
	if (value === null) {
		return undefined;
	}
	if (type === undefined || type === String) {
		return value;
	}
	if (type === Number) {
		return Number(value);
	}
	if (type === Object || type === Array) {
		return JSON.parse(value);
	}
	return (type as (value: string) => unknown)(value);
}

/**
 * Takes the element's children out, grouped by slot, and returns slot renders
 * that put them back where the component renders each slot.
 */
function movedSlots(host: HTMLElement): Record<string, SlotRender> | undefined {
	// Whitespace between children is kept, but whitespace (or comments) alone
	// doesn't fill a slot
	const groups: Record<string, Node[]> = {};
	const filled = new Set<string>();
	while (host.firstChild !== null) {
		const node = host.firstChild;
		node.remove();
		if (node.nodeType === 8) continue;
		const name = slotName(node);
		(groups[name] ??= []).push(node);
		if (!isBlank(node)) filled.add(name);
	}

	const names = [...filled];
	if (names.length === 0) return undefined;

	const slots: Record<string, SlotRender> = {};
	for (const name of names) {
		const nodes = groups[name];
		slots[name] = (_props, _context, parent, anchor) => {
			for (const node of nodes) {
				parent.insertBefore(node, anchor);
			}
		};
	}
	return slots;
}

/**
 * Returns slot renders that render a native `<slot>` for each slot that the
 * element's children fill.
 */
function nativeSlots(host: HTMLElement): Record<string, SlotRender> | undefined {
	const names = new Set<string>();
	for (const node of host.childNodes) {
		if (isBlank(node) || node.nodeType === 8) continue;
		names.add(slotName(node));
	}
	if (names.size === 0) return undefined;

	const slots: Record<string, SlotRender> = {};
	for (const name of names) {
		slots[name] = (_props, _context, parent, anchor) => {
			const slot = host.ownerDocument.createElement("slot");
			if (name !== "_") slot.name = name;
			parent.insertBefore(slot, anchor);
		};
	}
	return slots;
}

function slotName(node: Node): string {
	return node.nodeType === 1 ? ((node as Element).getAttribute("slot") ?? "_") : "_";
}

function isBlank(node: Node): boolean {
	return node.nodeType === 3 && node.textContent!.trim() === "";
}

function adoptStyles(shadow: ShadowRoot, styles: string | (string | CSSStyleSheet)[]): void {
	const list = Array.isArray(styles) ? styles : [styles];
	shadow.adoptedStyleSheets = list.map((style) => {
		if (typeof style !== "string") return style;
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(style);
		return sheet;
	});
}
