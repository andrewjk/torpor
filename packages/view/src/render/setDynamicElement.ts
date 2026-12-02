import context from "./context";
import { copyEventListeners } from "./delegatedEvents";

// TODO: Should we @toggle this instead? That would call onmount etc again for the new element

export default function setDynamicElement(el: HTMLElement, tag: string): HTMLElement {
	// If hydrating, it should already have been created as the correct element
	if (context.hydrationNode !== null) {
		return el;
	}

	// The tag expression can re-run without changing the tag (it reads other
	// state), and replacing the element would drop its state for nothing
	if (el.localName === tag.toLowerCase() || el.localName === tag) {
		return el;
	}

	// Replace the old element with the new element
	let newElement = el.ownerDocument.createElement(tag);
	for (const attr of el.attributes) {
		newElement.setAttributeNS(null, attr.name, attr.value);
	}
	// Carry over event listeners, so a reactive `self` tag change doesn't
	// silently drop the element's handlers
	copyEventListeners(el, newElement);
	newElement.replaceChildren(...el.childNodes.values());
	el.replaceWith(newElement);

	return newElement;
}
