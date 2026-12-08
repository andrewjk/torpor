import {
	type BoundFunctions,
	getQueriesForElement,
	prettyDOM,
	queries,
} from "@testing-library/dom";
import {
	$watch,
	type Component,
	type SlotRender,
	mount,
	t_add_fragment,
	unmount,
} from "@torpor/view";

/**
 * Slot content to render a component with: an HTML string, another component
 * (with optional props), or a slot render function.
 */
export type SlotContent =
	| string
	| { component: Component; props?: Record<PropertyKey, any> }
	| SlotRender;

/** Options for `render` */
export interface RenderOptions<P extends Record<PropertyKey, any> = Record<PropertyKey, any>> {
	/** The component's props. They are watched, so `rerender` updates them in place */
	props?: P;
	/** The component's slots, keyed by name (`_` is the default slot) */
	slots?: Record<string, SlotContent>;
	/** The root `$context`, which the component and its children inherit */
	context?: Record<PropertyKey, any>;
	/**
	 * The element to render into. Defaults to a new `<div>` appended to
	 * `baseElement`. It must have no child elements
	 */
	container?: HTMLElement;
	/**
	 * The element that queries are bound to. Defaults to `container`'s parent,
	 * or `document.body`
	 */
	baseElement?: HTMLElement;
}

/**
 * Testing Library's queries, bound to the base element. Re-mapped so that
 * they're typed as plain functions rather than methods, as they're meant to
 * be destructured (`const { getByText } = render(...)`)
 */
export type BoundQueries = {
	[K in keyof BoundFunctions<typeof queries> as K]: BoundFunctions<typeof queries>[K];
};

/** What `render` returns */
export type RenderResult<P extends Record<PropertyKey, any> = Record<PropertyKey, any>> = {
	/** The element the component was rendered into */
	container: HTMLElement;
	/** The element that the returned queries are bound to */
	baseElement: HTMLElement;
	/** The component's props, which are watched: setting a prop updates the component */
	props: P;
	/** Updates some of the component's props, re-running what depends on them */
	rerender: (props: Partial<P>) => void;
	/** Removes the component, running its cleanups */
	unmount: () => void;
	/** Logs the rendered DOM (or `element`'s) */
	debug: (element?: Element | DocumentFragment) => void;
	/** Returns a copy of the rendered DOM */
	asFragment: () => DocumentFragment;
} & BoundQueries;

interface Mounted {
	container: HTMLElement;
	ownsContainer: boolean;
}

const mounted = new Set<Mounted>();

/**
 * Renders a component into the document, and returns the rendered container
 * with Testing Library queries bound to it.
 *
 * Effects run synchronously, so a change (`fireEvent.click(button)`,
 * `rerender({ ... })`) is in the DOM when the call returns. Use `waitFor` or
 * the `findBy` queries for async work like `@await`.
 *
 * @param component The component to render: import it from its `.torp` file
 * @param options Props, slots and context to render it with
 */
export function render<P extends Record<PropertyKey, any> = Record<PropertyKey, any>>(
	component: Component<P>,
	options: RenderOptions<P> = {},
): RenderResult<P> {
	const baseElement = options.baseElement ?? options.container?.parentElement ?? document.body;
	const ownsContainer = options.container === undefined;
	const container = options.container ?? baseElement.appendChild(document.createElement("div"));
	const entry: Mounted = { container, ownsContainer };
	mounted.add(entry);

	const props = $watch({ ...options.props } as P);
	mount(container, component, props, slotRenders(options.slots), options.context);

	return {
		container,
		baseElement,
		props,
		rerender: (newProps) => {
			Object.assign(props, newProps);
		},
		unmount: () => {
			if (mounted.delete(entry)) {
				teardown(entry);
			}
		},
		debug: (element = baseElement) => {
			console.log(prettyDOM(element as Element));
		},
		asFragment: () => {
			const template = document.createElement("template");
			template.innerHTML = container.innerHTML;
			return template.content;
		},
		...getQueriesForElement(baseElement),
	};
}

/**
 * Removes every component that `render` rendered. Runs after each test when
 * the test framework's `afterEach` is a global, or when `@torpor/testing/vitest`
 * is imported (e.g. as a Vitest setup file)
 */
export function cleanup(): void {
	for (const entry of mounted) {
		teardown(entry);
	}
	mounted.clear();
}

function teardown(entry: Mounted): void {
	unmount(entry.container);
	if (entry.ownsContainer) {
		entry.container.remove();
	}
}

function slotRenders(
	slots: Record<string, SlotContent> | undefined,
): Record<string, SlotRender> | undefined {
	if (slots === undefined) return undefined;
	const renders: Record<string, SlotRender> = {};
	for (const [name, content] of Object.entries(slots)) {
		renders[name] = slotRender(content);
	}
	return renders;
}

function slotRender(content: SlotContent): SlotRender {
	if (typeof content === "function") {
		return content;
	}
	if (typeof content === "string") {
		return (_slot, _context, parent, anchor) => {
			const template = document.createElement("template");
			template.innerHTML = content;
			const fragment = template.content;
			// Text-only content still needs a node to mark where the slot is
			if (fragment.firstChild === null) {
				fragment.appendChild(document.createTextNode(""));
			}
			t_add_fragment(fragment, parent, anchor);
		};
	}
	return (slot, context, parent, anchor) => {
		content.component({ ...content.props, ...slot }, context, undefined, parent, anchor);
	};
}
