import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import parse from "../../src/compile/parse";
import $watch from "../../src/watch/$watch";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

const source = `
export default function Fragment($props: { show: boolean; name: string; items: string[] }) {
	@render {
		<p>
			@if ($props.show) {
				<>Hello, {$props.name}!</>
			} else {
				<>Goodbye <b>{$props.name}</b></>
			}
		</p>
		<ul>
			@for (let item of $props.items) {
				<><li>{item}</li>, </>
			}
		</ul>
		<>Root {$props.name}</>
	}
}
`;

test("fragment -- mounted", async () => {
	let $state = $watch({ show: true, name: "Ann", items: ["a", "b"] });

	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component, $state);

	check(container, $state);
});

test("fragment -- hydrated", async () => {
	let $state = $watch({ show: true, name: "Ann", items: ["a", "b"] });

	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent, $state);

	check(container, $state);
});

test("fragment -- server", async () => {
	const component = await importComponent(import.meta.filename, source, "server");
	const { body } = await component({ show: false, name: "Bo", items: ["x"] });
	const text = body
		.replace(/<![^>]*>/g, "")
		.replace(/\s+/g, " ")
		.replace(/> /g, ">");
	expect(text).toContain("<p>Goodbye <b>Bo</b></p>");
	expect(text).toContain("<ul><li>x</li>, </ul>");
	expect(text).toContain("Root Bo");
});

function check(container: HTMLElement, $state: any) {
	const p = container.querySelector("p")!;
	expect(p.textContent?.trim()).toBe("Hello, Ann!");
	expect(p.children).toHaveLength(0);
	expect(container.querySelector("ul")!.textContent?.replace(/\s+/g, " ").trim()).toBe("a, b,");
	expect(container.querySelectorAll("li")).toHaveLength(2);
	expect(container.textContent).toContain("Root Ann");

	$state.name = "Cy";
	expect(p.textContent?.trim()).toBe("Hello, Cy!");
	expect(container.textContent).toContain("Root Cy");

	$state.show = false;
	expect(p.textContent?.trim()).toBe("Goodbye Cy");
	expect(p.querySelector("b")).toHaveTextContent("Cy");

	$state.items.push("c");
	expect(container.querySelectorAll("li")).toHaveLength(3);
	expect(container.querySelector("ul")!.textContent?.replace(/\s+/g, " ").trim()).toBe("a, b, c,");
}

test("fragment -- unclosed", () => {
	const parsed = parse(`
export default function Test() {
	@render {
		@if (true) {
			<>Text
		}
	}
}
`);
	expect(parsed.errors.map((e) => e.message)).toContain("Unclosed fragment");
});

test("fragment -- no node left in the template", () => {
	const parsed = parse(`
export default function Test() {
	@render {
		@if (true) {
			<>Text <b>bold</b></>
		}
	}
}
`);
	expect(parsed.errors).toEqual([]);
	expect(JSON.stringify(parsed.template?.components)).toContain('"tagName":"b"');
	expect(JSON.stringify(parsed.template?.components)).not.toContain('"tagName":""');
});
