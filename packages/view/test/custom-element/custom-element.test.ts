import { expect, test } from "vite-plus/test";
import defineCustomElement from "../../src/render/defineCustomElement";
import importComponent from "../importComponent";

const source = `
export default function CustomElement($props: {
	label?: string;
	maxCount?: number;
	open?: boolean;
	item?: { name: string };
	onincrement?: (count: number) => void;
	log?: string[];
}) {
	let $state = $watch({ count: 0 });
	$run(() => {
		return () => $props.log?.push("cleanup");
	});
	@render {
		<div class="header">
			<slot name="header">No header</slot>
		</div>
		<p class="label">{$props.label}</p>
		<p class="max">{typeof $props.maxCount}:{$props.maxCount}</p>
		<p class="open">{$props.open ? "open" : "closed"}</p>
		<p class="item">{$props.item?.name}</p>
		<button onclick={() => $props.onincrement?.(++$state.count)}>+1</button>
		<div class="body">
			<slot>No body</slot>
		</div>
	}
}
`;

let index = 0;
async function define(options: Parameters<typeof defineCustomElement>[2]) {
	const component = await importComponent(import.meta.filename, source, "client");
	const name = `test-element-${++index}`;
	defineCustomElement(name, component, options);
	return name;
}

/** Inner HTML without the comments that anchor slot content */
function html(el: Element): string {
	return el.innerHTML.replaceAll("<!---->", "");
}

const props = { label: String, maxCount: Number, open: Boolean, item: Object };

test("props come from attributes and properties", async () => {
	const name = await define({ props });
	document.body.innerHTML = `<${name} label="Hi" max-count="5" open></${name}>`;
	const el = document.body.firstElementChild as any;

	expect(el.querySelector(".label").textContent).toBe("Hi");
	expect(el.querySelector(".max").textContent).toBe("number:5");
	expect(el.querySelector(".open").textContent).toBe("open");

	el.setAttribute("label", "Bye");
	el.setAttribute("open", "false");
	expect(el.querySelector(".label").textContent).toBe("Bye");
	expect(el.querySelector(".open").textContent).toBe("closed");
	expect(el.label).toBe("Bye");

	el.item = { name: "Thing" };
	expect(el.querySelector(".item").textContent).toBe("Thing");
	el.setAttribute("item", '{"name":"Other"}');
	expect(el.querySelector(".item").textContent).toBe("Other");

	el.removeAttribute("max-count");
	expect(el.querySelector(".max").textContent).toBe("undefined:");
	document.body.innerHTML = "";
});

test("properties set before the element is defined are kept", async () => {
	const component = await importComponent(import.meta.filename, source, "client");
	const name = `test-element-${++index}`;
	const el = document.createElement(name) as any;
	el.label = "Early";
	document.body.appendChild(el);

	defineCustomElement(name, component, { props });
	expect(el.querySelector(".label").textContent).toBe("Early");
	el.label = "Late";
	expect(el.querySelector(".label").textContent).toBe("Late");
	document.body.innerHTML = "";
});

test("children fill the default and named slots", async () => {
	const name = await define({ props });
	document.body.innerHTML = `<${name}><b>Bold</b> <i>italic</i><h2 slot="header">Title</h2></${name}>`;
	const el = document.body.firstElementChild!;

	expect(html(el.querySelector(".header")!)).toBe('<h2 slot="header">Title</h2>');
	expect(html(el.querySelector(".body")!)).toBe("<b>Bold</b> <i>italic</i>");
	document.body.innerHTML = "";
});

test("slots that aren't filled show their fallback", async () => {
	const name = await define({ props });
	document.body.innerHTML = `<${name}>
	</${name}>`;
	const el = document.body.firstElementChild!;

	expect(el.querySelector(".header")!.textContent).toBe("No header");
	expect(el.querySelector(".body")!.textContent).toBe("No body");
	document.body.innerHTML = "";
});

test("events are dispatched from the element", async () => {
	const name = await define({ events: ["increment"] });
	document.body.innerHTML = `<div><${name}></${name}></div>`;
	const details: number[] = [];
	document.body.firstElementChild!.addEventListener("increment", (e) => {
		details.push((e as CustomEvent).detail);
	});

	const button = document.body.querySelector("button")!;
	button.click();
	button.click();
	expect(details).toEqual([1, 2]);
	document.body.innerHTML = "";
});

test("removing the element unmounts it, moving it doesn't", async () => {
	const name = await define({ props: { log: Object } });
	const log: string[] = [];
	const el = document.createElement(name) as any;
	el.log = log;
	document.body.appendChild(el);
	el.querySelector("button").click();

	// Moved: the same render stays
	const other = document.createElement("div");
	document.body.appendChild(other);
	other.appendChild(el);
	await Promise.resolve();
	expect(log).toEqual([]);
	expect(el.querySelector("button")).not.toBeNull();

	// Removed: its effects are cleaned up and its content removed
	el.remove();
	await Promise.resolve();
	expect(log).toEqual(["cleanup"]);
	expect(el.childNodes).toHaveLength(0);

	// Added again: rendered afresh
	document.body.appendChild(el);
	expect(el.querySelector(".label")).not.toBeNull();
	document.body.innerHTML = "";
});

test("slot content survives being removed and added again", async () => {
	const name = await define({ props });
	document.body.innerHTML = `<${name}><b>Bold</b></${name}>`;
	const el = document.body.firstElementChild!;

	el.remove();
	await Promise.resolve();
	document.body.appendChild(el);
	expect(html(el.querySelector(".body")!)).toBe("<b>Bold</b>");
	document.body.innerHTML = "";
});

test("with shadow, it renders into a shadow root with native slots", async () => {
	const name = await define({ props, shadow: true });
	document.body.innerHTML = `<${name} label="Hi"><b>Bold</b><h2 slot="header">Title</h2></${name}>`;
	const el = document.body.firstElementChild!;
	const shadow = el.shadowRoot!;

	expect(shadow).not.toBeNull();
	expect(shadow.querySelector(".label")!.textContent).toBe("Hi");
	expect(html(shadow.querySelector(".header")!)).toBe('<slot name="header"></slot>');
	expect(html(shadow.querySelector(".body")!)).toBe("<slot></slot>");
	// The children stay where they are, to be shown in the slots
	expect(el.innerHTML).toBe('<b>Bold</b><h2 slot="header">Title</h2>');
	document.body.innerHTML = "";
});

test("with shadow, events from inside are handled", async () => {
	const name = await define({ shadow: true, events: ["increment"] });
	document.body.innerHTML = `<${name}></${name}>`;
	const el = document.body.firstElementChild!;
	const details: number[] = [];
	el.addEventListener("increment", (e) => details.push((e as CustomEvent).detail));

	el.shadowRoot!.querySelector("button")!.click();
	expect(details).toEqual([1]);
	document.body.innerHTML = "";
});

test("with shadow, styles are adopted by the shadow root", async () => {
	const name = await define({ shadow: true, styles: [".label { color: red; }"] });
	document.body.innerHTML = `<${name}></${name}>`;
	const shadow = document.body.firstElementChild!.shadowRoot!;

	expect(shadow.adoptedStyleSheets).toHaveLength(1);
	expect(shadow.adoptedStyleSheets[0].cssRules[0].cssText).toBe(".label { color: red; }");
	document.body.innerHTML = "";
});
