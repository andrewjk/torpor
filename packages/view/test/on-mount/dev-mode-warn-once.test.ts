import { expect, test, vi } from "vite-plus/test";
import devContext from "../../src/dev/devContext";
import { t_hmr_wrap } from "../../src/render/hmr";
import $watch from "../../src/watch/$watch";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

// An element's `onmount` that reads a prop runs for every element it's on, so
// the dev warning about reading reactive state in it is shown once, not once
// per element, and names the component it came from
const source = `
export default function DevModeWarnOnce($props: { items: Array<{ id: number }>, attach: (el: HTMLElement) => void }) {
	@render {
		<ul>
			@for (let item of $props.items) {
				@key = item.id
				<li onmount={(el: HTMLElement) => $props.attach(el)}>{item.id}</li>
			}
		</ul>
	}
}
`;

test("dev mode warns once for an onmount that runs on many elements", async () => {
	const attached: HTMLElement[] = [];
	const $state = $watch({
		items: [{ id: 1 }, { id: 2 }, { id: 3 }],
		attach: (el: HTMLElement) => {
			attached.push(el);
		},
	});

	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	const wrapped = t_hmr_wrap("src/DevModeWarnOnce.torp:DevModeWarnOnce", component);

	const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
	const prevEnabled = devContext.enabled;
	devContext.enabled = true;
	try {
		mountComponent(container, wrapped, $state);
		$state.items.push({ id: 4 });
	} finally {
		devContext.enabled = prevEnabled;
	}
	// The warning is shown after the render
	await Promise.resolve();

	expect(attached).toHaveLength(4);
	expect(warn).toHaveBeenCalledTimes(1);
	expect(warn.mock.calls[0][0]).toContain("in src/DevModeWarnOnce.torp:DevModeWarnOnce");
	expect(warn.mock.calls[0][0]).toContain("$peek");
	warn.mockRestore();
});
