import { fireEvent, getByRole, getByText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

// A tag expression that re-runs without changing the tag keeps the element
const source = `
export default function SpecialElementSameTag() {
	let $state = $watch({ level: 1 });
	@render {
		<@element self={$state.level > 5 ? "section" : "div"} data-testid="dynamic">
			<input />
		</@element>
		<button onclick={() => $state.level++}>up</button>
		<button onclick={() => $state.level = 10}>jump</button>
	}
}
`;

test("dynamic element with the same tag -- mounted", async () => {
	const container = document.createElement("div");
	document.body.appendChild(container);
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component);

	check(container);
	container.remove();
});

test("dynamic element with the same tag -- hydrated", async () => {
	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent);

	check(container);
	container.remove();
});

function check(container: HTMLElement) {
	const before = container.querySelector("[data-testid=dynamic]")!;
	expect(before.localName).toBe("div");
	const input = getByRole(container, "textbox") as HTMLInputElement;
	input.value = "typed";

	fireEvent.click(getByText(container, "up"));
	expect(container.querySelector("[data-testid=dynamic]")).toBe(before);

	// A real change still swaps it, keeping its children
	fireEvent.click(getByText(container, "jump"));
	const after = container.querySelector("[data-testid=dynamic]")!;
	expect(after.localName).toBe("section");
	expect((getByRole(container, "textbox") as HTMLInputElement).value).toBe("typed");
}
