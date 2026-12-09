import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

// An `@const` follows the state it reads, wherever it's declared and read
const source = `
export default function ConstReactive() {
	let $state = $watch({
		n: 1,
		show: true,
		path: "/w/b2",
		items: [{ id: 1, name: "a" }, { id: 2, name: "b" }],
		clicked: "",
	});

	@render {
		@const [, section, id] = $state.path.split("/")
		@const doubled = $state.n * 2
		@const quadrupled = doubled * 2
		@const big = $state.items.filter((item) => item.id >= $state.n)
		<p id="split">{section}:{id}</p>
		<p id="chain">{quadrupled}</p>
		<Child value={doubled} />
		<button id="read" onclick={() => ($state.clicked = "clicked " + doubled)}>read</button>
		<p id="clicked">{$state.clicked}</p>
		@if ($state.show) {
			@const tripled = $state.n * 3
			<p id="in-if">{tripled}</p>
		}
		@switch (doubled) {
			case 2: {
				<p id="switch">two</p>
			}
			default: {
				<p id="switch">other</p>
			}
		}
		<ul>
			@for (let item of big) {
				@const label = item.name.toUpperCase() + doubled
				<li>{label}</li>
			}
		</ul>
		@if (doubled > 2) {
			<p id="cond">big {doubled}</p>
		}
		@try {
			@const inTry = "try " + doubled
			<p id="try">{inTry}</p>
		} catch (err) {
			<p>{err.message}</p>
		}
		<button id="go" onclick={() => { $state.n = 2; $state.path = "/x/a1"; }}>go</button>
	}
}

function Child($props: { value: number }) {
	@render {
		<p id="child">child {$props.value}</p>
	}
}
`;

function check(container: HTMLElement) {
	const text = (selector: string) => container.querySelector(selector)?.textContent ?? null;
	const items = () => [...container.querySelectorAll("li")].map((li) => li.textContent);
	const click = (selector: string) => (container.querySelector(selector) as HTMLElement).click();

	expect(text("#split")).toBe("w:b2");
	expect(text("#chain")).toBe("4");
	expect(text("#child")).toBe("child 2");
	expect(text("#in-if")).toBe("3");
	expect(text("#switch")).toBe("two");
	expect(items()).toEqual(["A2", "B2"]);
	expect(text("#cond")).toBe(null);
	expect(text("#try")).toBe("try 2");
	click("#read");
	expect(text("#clicked")).toBe("clicked 2");

	click("#go");
	expect(text("#split")).toBe("x:a1");
	expect(text("#chain")).toBe("8");
	expect(text("#child")).toBe("child 4");
	expect(text("#in-if")).toBe("6");
	expect(text("#switch")).toBe("other");
	expect(items()).toEqual(["B4"]);
	expect(text("#cond")).toBe("big 4");
	expect(text("#try")).toBe("try 4");
	click("#read");
	expect(text("#clicked")).toBe("clicked 4");
}

test("const reactive -- mounted", async () => {
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component);

	check(container);
});

test("const reactive -- hydrated", async () => {
	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent);

	check(container);
});
