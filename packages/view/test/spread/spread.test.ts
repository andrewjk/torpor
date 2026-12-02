import "@testing-library/jest-dom/vitest";
import { expect, test, vi } from "vite-plus/test";
import $watch from "../../src/watch/$watch";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

const source = `
export default function Spread($props: { attrs: Record<string, any>; childProps: Record<string, any> }) {
	@render {
		<button id="target" {...$props.attrs} type="button">Go</button>
		<Child {...$props.childProps} fixed="mine" />
	}
}

function Child($props: { label?: string; fixed?: string; extra?: string }) {
	@render {
		<p id="child">{$props.label}/{$props.fixed}/{$props.extra ?? "none"}</p>
	}
}
`;

function state(onclick: () => void) {
	return $watch({
		attrs: {
			"aria-label": "Go now",
			role: "switch",
			disabled: true,
			hidden: false,
			class: { on: true, off: false },
			style: { color: "red" },
			type: "submit",
			onclick,
		} as Record<string, any>,
		childProps: { label: "Hi", fixed: "theirs" } as Record<string, any>,
	});
}

test("spread -- mounted", async () => {
	const onclick = vi.fn();
	const $state = state(onclick);
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component, $state);

	await check(container, $state, onclick);
});

test("spread -- hydrated", async () => {
	const onclick = vi.fn();
	const $state = state(onclick);
	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent, $state);

	await check(container, $state, onclick);
});

test("spread -- server", async () => {
	const component = await importComponent(import.meta.filename, source, "server");
	const { body } = await component(state(() => {}));
	expect(body).toContain(
		`<button id="target" aria-label="Go now" role="switch" disabled class="on" style="color: red" type="button">`,
	);
	expect(body).toContain(`Hi/mine/none`);
});

async function check(container: HTMLElement, $state: any, onclick: () => void) {
	const button = container.querySelector("button")!;
	expect(button).toHaveAttribute("aria-label", "Go now");
	expect(button).toHaveAttribute("role", "switch");
	expect(button).toHaveAttribute("disabled", "");
	expect(button).not.toHaveAttribute("hidden");
	expect(button).toHaveAttribute("class", "on");
	expect(button.style.color).toBe("red");
	// Explicit attributes win
	expect(button).toHaveAttribute("type", "button");
	expect(button).toHaveAttribute("id", "target");

	button.removeAttribute("disabled");
	button.click();
	expect(onclick).toHaveBeenCalledTimes(1);

	// Changes and removals
	$state.attrs = { "aria-label": "Stop", "data-x": "1" };
	expect(button).toHaveAttribute("aria-label", "Stop");
	expect(button).toHaveAttribute("data-x", "1");
	expect(button).not.toHaveAttribute("role");
	expect(button).not.toHaveAttribute("class");
	expect(button).not.toHaveAttribute("style");
	expect(button).toHaveAttribute("type", "button");
	button.click();
	expect(onclick).toHaveBeenCalledTimes(1);

	// A key added to the same object
	$state.attrs.title = "Tip";
	expect(button).toHaveAttribute("title", "Tip");

	// Component props
	const p = container.querySelector("#child")!;
	expect(p).toHaveTextContent("Hi/mine/none");
	$state.childProps.extra = "more";
	expect(p).toHaveTextContent("Hi/mine/more");
	$state.childProps = { label: "Bye" };
	expect(p).toHaveTextContent("Bye/mine/none");
}

const scopedSource = `
export default function Scoped($props: { attrs: Record<string, any> }) {
	@render {
		<p {...$props.attrs}>Text</p>
	}
	@style {
		p { color: blue; }
	}
}
`;

test("spread -- keeps the scoped class", async () => {
	const $state = $watch({ attrs: { class: "big" } as Record<string, any> });
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, scopedSource, "client");
	mountComponent(container, component, $state);
	const p = container.querySelector("p")!;
	expect(p.className).toMatch(/^big torp-\S+$/);
	$state.attrs = {};
	expect(p.className).toMatch(/^torp-\S+$/);

	const server = await importComponent(import.meta.filename, scopedSource, "server");
	const { body } = await server({ attrs: { class: "big" } });
	expect(body).toMatch(/<p class="big torp-\S+">/);
	const empty = await server({ attrs: {} });
	expect(empty.body).toMatch(/<p class="torp-\S+">/);
});

const callSource = `
export default function Call($props: { attrs: (kind: string, size: number) => Record<string, any> }) {
	@render {
		<p {...$props.attrs("note", 2)}>Text</p>
	}
}
`;

test("spread -- an expression with spaces", async () => {
	const attrs = (kind: string, size: number) => ({ "data-kind": kind, "data-size": size });
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, callSource, "client");
	mountComponent(container, component, { attrs });
	const p = container.querySelector("p")!;
	expect(p).toHaveAttribute("data-kind", "note");
	expect(p).toHaveAttribute("data-size", "2");

	const server = await importComponent(import.meta.filename, callSource, "server");
	const { body } = await server({ attrs });
	expect(body).toContain(`<p data-kind="note" data-size="2">`);
});
