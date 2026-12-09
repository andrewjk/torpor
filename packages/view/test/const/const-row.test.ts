import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import $watch from "../../src/watch/$watch";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

const source = `
export default function ConstRow($props: { rows: { id: number; name: string }[] }) {
	@render {
		@for (let row of $props.rows) {
			@const label = row.name.toUpperCase()
			<p>{label}</p>
		}
	}
}
`;

test("const reactive -- a row's @const follows its item", async () => {
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	const props = $watch({ rows: [{ id: 1, name: "a" }] });
	mountComponent(container, component, props);
	expect(container.querySelector("p")).toHaveTextContent("A");

	// The row is kept and its item replaced in place
	props.rows = [{ id: 1, name: "b" }];
	expect(container.querySelector("p")).toHaveTextContent("B");
});
