import "@testing-library/jest-dom/vitest";
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vite-plus/test";
import build from "../../src/compile/build";
import parse from "../../src/compile/parse";
import mount from "../../src/render/mount";
import $watch from "../../src/watch/$watch";

const tempFolder = path.join(__dirname, "components", "temp");
const renderFolder = path.resolve(__dirname, "../../src/index.ts").replaceAll("\\", "/");

// Compiles a component file the way `@torpor/vite` does for a dev client
// build, wrapping each component for hot reloading, and imports it
async function importHmr(id: string, source: string): Promise<any> {
	const parsed = parse(source);
	if (!parsed.ok || !parsed.template) throw new Error("Parse failed");
	const built = build(parsed.template, { hmr: true, renderFolder });
	let code = built.code;
	code += `\nimport { t_hmr_wrap as t_hmr_wrap_ } from "${renderFolder}";\n`;
	for (const c of parsed.template.components) {
		code += `${c.name} = t_hmr_wrap_(${JSON.stringify(id + "#" + c.name)}, ${c.name});\n`;
	}
	fs.mkdirSync(tempFolder, { recursive: true });
	const file = path.join(tempFolder, `${id}.ts`);
	fs.writeFileSync(file, code);
	return await import(file);
}

// A removed keyed row's child component must stop reacting to state from
// outside the row. Each child is wrapped for hot reloading, whose region must
// be released with the row's
const source = `
export default function List($props: { state: { tab: string, items: Array<{ id: string, hidden: boolean }> } }) {
	function visible() {
		return $props.state.items.filter((i) => !i.hidden || i.id === $props.state.tab);
	}

	@render {
		@for (let item of visible()) {
			@key = item.id
			<Panel value={item.id} state={$props.state} />
		}
		<footer>after</footer>
	}
}

function Panel($props: { value: string, state: { tab: string } }) {
	@render {
		@if ($props.state.tab === $props.value) {
			<p>panel {$props.value}</p>
		}
	}
}
`;

test("a removed row's child component stops running when wrapped for hot reloading", async () => {
	const module = await importHmr("HmrListRow", source);
	const $state = $watch({
		tab: "home",
		items: [
			{ id: "a", hidden: false },
			{ id: "b", hidden: true },
		],
	});

	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, module.default, { state: $state });

	const panels = () => Array.from(container.querySelectorAll("p")).map((p) => p.textContent);

	for (let i = 0; i < 3; i++) {
		$state.tab = "b";
		expect(panels()).toEqual(["panel b"]);
		$state.tab = "home";
		expect(panels()).toEqual([]);
	}
	expect(container.querySelector("footer")).toHaveTextContent("after");
	container.remove();
});
