import { fireEvent, queryByText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vite-plus/test";
import build from "../../src/compile/build";
import parse from "../../src/compile/parse";
import mount from "../../src/render/mount";
import { t_hmr_apply } from "../../src/render/hmr";

const tempFolder = path.join(__dirname, "components", "temp");
const renderFolder = path.resolve(__dirname, "../../src/index.ts").replaceAll("\\", "/");
let version = 0;

// Compiles a component file the way `@torpor/unplugin` does for a dev client
// build, wrapping each component for hot reloading under `id`, and imports it
async function importVersion(id: string, source: string): Promise<any> {
	const parsed = parse(source);
	if (!parsed.ok || !parsed.template) throw new Error("Parse failed");
	const built = build(parsed.template, { hmr: true, renderFolder });
	let code = built.code;
	const names = parsed.template.components.map((c) => c.name!);
	code += `\nimport { t_hmr_wrap as t_hmr_wrap_ } from "${renderFolder}";\n`;
	for (const name of names) {
		code += `${name} = t_hmr_wrap_(${JSON.stringify(id + "#" + name)}, ${name});\n`;
	}
	fs.mkdirSync(tempFolder, { recursive: true });
	const file = path.join(tempFolder, `${id}-${++version}.ts`);
	fs.writeFileSync(file, code);
	return await import(file);
}

function text(el: Element): string {
	return el.textContent!.replace(/\s+/g, " ").trim();
}

function ids(id: string, source: string) {
	const parsed = parse(source);
	return parsed.template!.components.map((c) => `${id}#${c.name}`);
}

const counterV1 = `
export default function Counter() {
	let $state = $watch({ count: 0, step: 1 });
	@render {
		<button onclick={() => $state.count += $state.step}>Add</button>
		<p>Count: {$state.count}</p>
	}
}
`;

const counterV2 = `
export default function Counter() {
	let $state = $watch({ count: 0, step: 10 });
	@render {
		<button onclick={() => $state.count += $state.step}>Add</button>
		<p>The count is {$state.count}</p>
	}
}
`;

test("hmr re-renders a component with its state kept", async () => {
	const v1 = await importVersion("Counter", counterV1);
	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, v1.default);

	fireEvent.click(queryByText(container, "Add")!);
	fireEvent.click(queryByText(container, "Add")!);
	expect(queryByText(container, "Count: 2")).toBeInTheDocument();

	const v2 = await importVersion("Counter", counterV2);
	// The importer keeps the first version's export, which renders the new code
	expect(v2.default).toBe(v1.default);
	expect(t_hmr_apply(ids("Counter", counterV2))).toBe(true);

	// Changed markup, kept state (data values carry over, even `step`)
	expect(queryByText(container, "Count: 2")).toBeNull();
	expect(queryByText(container, "The count is 2")).toBeInTheDocument();
	expect(container.querySelectorAll("button")).toHaveLength(1);

	// Still reactive, and the old effects are gone
	fireEvent.click(queryByText(container, "Add")!);
	expect(queryByText(container, "The count is 3")).toBeInTheDocument();
	expect(container.querySelectorAll("p")).toHaveLength(1);

	container.remove();
});

const parentV1 = `
export default function Parent() {
	let $state = $watch({ show: true, label: "first" });
	@render {
		<h1>Parent</h1>
		<button onclick={() => $state.show = !$state.show}>Toggle</button>
		@if ($state.show) {
			<Child name={$state.label} />
		}
		<footer>end</footer>
	}
}

function Child($props: { name: string }) {
	let $state = $watch({ clicks: 0 });
	@render {
		<span onclick={() => $state.clicks++}>{$props.name} {$state.clicks}</span>
	}
}
`;

const parentV2 = parentV1.replace(
	"<span onclick={() => $state.clicks++}>{$props.name} {$state.clicks}</span>",
	"<span onclick={() => $state.clicks++}>child {$props.name} {$state.clicks}</span>",
);

test("hmr re-renders a nested component in place, keeping the parent working", async () => {
	const v1 = await importVersion("Parent", parentV1);
	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, v1.default);

	fireEvent.click(queryByText(container, "first 0")!);
	expect(queryByText(container, "first 1")).toBeInTheDocument();

	await importVersion("Parent", parentV2);
	expect(t_hmr_apply(["Parent#Child"])).toBe(true);

	// Re-rendered in the same place, with its state
	expect(text(container)).toBe("Parent Toggle child first 1 end");

	// The parent's branch still clears and restores the new child
	fireEvent.click(queryByText(container, "Toggle")!);
	expect(text(container)).toBe("Parent Toggle end");
	fireEvent.click(queryByText(container, "Toggle")!);
	expect(text(container)).toBe("Parent Toggle child first 0 end");

	// And the parent's own re-render keeps its state too
	fireEvent.click(queryByText(container, "Toggle")!);
	const v3 = await importVersion("Parent", parentV2.replace("<h1>Parent</h1>", "<h2>Parent</h2>"));
	expect(v3.default).toBe(v1.default);
	expect(t_hmr_apply(["Parent#Parent", "Parent#Child"])).toBe(true);
	expect(container.querySelector("h2")).toBeInTheDocument();
	expect(text(container)).toBe("Parent Toggle end");
	fireEvent.click(queryByText(container, "Toggle")!);
	expect(text(container)).toBe("Parent Toggle child first 0 end");

	container.remove();
});
