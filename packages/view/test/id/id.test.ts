import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import $watch from "../../src/watch/$watch";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

const source = `
export default function Form($props: { fields: string[] }) {
	@render {
		<form>
			@for (let field of $props.fields) {
				<Field label={field} />
			}
		</form>
	}
}

function Field($props: { label: string }) {
	const id = $id();
	const hint = $id();

	@render {
		<label for={id}>{$props.label}</label>
		<input id={id} aria-describedby={hint} />
		<small id={hint}>Hint</small>
	}
}
`;

test("$id -- mounted", async () => {
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component, $watch({ fields: ["a", "b"] }));

	check(container);
});

test("$id -- server", async () => {
	const component = await importComponent(import.meta.filename, source, "server");
	const { body } = await component({ fields: ["a", "b"] });
	expect(body).toContain(`<!--t-id:t-s0--><!--t-id:t-s1--><label for="t-s0">`);
	expect(body).toContain(`<!--t-id:t-s2--><!--t-id:t-s3--><label for="t-s2">`);

	// Each render counts from the start
	const again = await component({ fields: ["a"] });
	expect(again.body).toContain(`<label for="t-s0">`);
});

test("$id -- hydrated", async () => {
	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	const $state = $watch({ fields: ["a", "b"] });
	await hydrateComponent(container, clientComponent, serverComponent, $state);

	check(container);
	expect(container.querySelector("label")).toHaveAttribute("for", "t-s0");
	expect(container.innerHTML).not.toContain("t-id:");

	// Components mounted after hydration count their own
	$state.fields.push("c");
	check(container);
});

function check(container: HTMLElement) {
	const labels = Array.from(container.querySelectorAll("label"));
	const ids = new Set<string>();
	for (const label of labels) {
		const input = label.nextElementSibling as HTMLInputElement;
		const hint = input.nextElementSibling as HTMLElement;
		expect(input.tagName).toBe("INPUT");
		expect(label.htmlFor).toBe(input.id);
		expect(input.getAttribute("aria-describedby")).toBe(hint.id);
		expect(input.id).not.toBe(hint.id);
		ids.add(input.id);
		ids.add(hint.id);
	}
	expect(ids.size).toBe(labels.length * 2);
}

const leafSource = `
export default function Leaf($props: { name: string }) {
	const id = $id();

	@render {
		<>Name: </><span id={id}>{$props.name}</span>
	}
}
`;

test("$id -- hydrated root that starts with text", async () => {
	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, leafSource, "client");
	const serverComponent = await importComponent(import.meta.filename, leafSource, "server");
	const $state = $watch({ name: "Ann" });
	await hydrateComponent(container, clientComponent, serverComponent, $state);

	const span = container.querySelector("span")!;
	expect(span.id).toBe("t-s0");
	expect(container.textContent).toBe("Name: Ann");
	$state.name = "Bo";
	expect(container.textContent).toBe("Name: Bo");
});
