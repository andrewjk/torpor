import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { $watch } from "../../src";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

const source = `
export default function TransitionMoveLeave($props: any) {
	function out() { return { keyframes: [{ opacity: 1 }, { opacity: 0 }] }; }
	@render {
		<ul>
			@for (let n of $props.items) {
				@key = n
				<li class={"i" + n} transition-move transition-out={out}>{n}</li>
			}
		</ul>
	}
}
`;

// jsdom has no layout: rows are 10px tall and stack in order, except those
// positioned absolutely, which sit where their style puts them
function fakeRect(this: Element): DOMRect {
	const el = this as HTMLElement;
	if (el.style.position === "absolute") {
		return { top: parseFloat(el.style.top), left: 0, width: 100, height: 10 } as DOMRect;
	}
	const rows = Array.from(el.parentElement?.children ?? []).filter(
		(c) => (c as HTMLElement).style.position !== "absolute",
	);
	return { top: rows.indexOf(el) * 10, left: 0, width: 100, height: 10 } as DOMRect;
}

let calls: { el: Element; keyframes: Keyframe[]; options: any; finish: () => void }[];
let original: { animate: unknown; rect: unknown; offsetTop: PropertyDescriptor | undefined };

beforeEach(() => {
	calls = [];
	original = {
		animate: Object.getOwnPropertyDescriptor(Element.prototype, "animate")?.value,
		rect: Object.getOwnPropertyDescriptor(Element.prototype, "getBoundingClientRect")?.value,
		offsetTop: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetTop"),
	};
	Object.defineProperty(HTMLElement.prototype, "offsetTop", {
		configurable: true,
		get(this: HTMLElement) {
			return fakeRect.call(this).top;
		},
	});
	Element.prototype.animate = function (this: Element, keyframes: any, options: any) {
		let finish!: () => void;
		const finished = new Promise<void>((resolve) => (finish = resolve));
		calls.push({ el: this, keyframes, options, finish });
		return { finished, cancel: vi.fn(), playState: "running", effect: { target: this } };
	} as unknown as Element["animate"];
	Element.prototype.getBoundingClientRect = fakeRect;
});

afterEach(() => {
	if (original.animate === undefined) {
		delete (Element.prototype as { animate?: unknown }).animate;
	} else {
		Element.prototype.animate = original.animate as Element["animate"];
	}
	Element.prototype.getBoundingClientRect = original.rect as Element["getBoundingClientRect"];
	Object.defineProperty(HTMLElement.prototype, "offsetTop", original.offsetTop!);
});

test("transition-move moves items up while one leaves, instead of after it's gone", async () => {
	const component = await importComponent(import.meta.filename, source, "client");
	const container = document.createElement("div");
	const $props = $watch({ items: [1, 2, 3, 4] });
	mountComponent(container, component, $props);

	$props.items = [1, 3, 4];

	// 2 stays to fade out, taken out of the layout where it was
	const leaving = container.querySelector(".i2") as HTMLElement;
	expect(leaving).not.toBeNull();
	expect(leaving.style.position).toBe("absolute");
	expect(leaving.style.top).toBe("10px");
	expect(leaving.style.width).toBe("100px");
	expect(leaving.style.height).toBe("10px");

	// So 3 and 4 move up into its place now, while it fades
	const moves = calls
		.filter((c) => c.options?.composite === "add")
		.map((c) => `${c.el.className} ${c.keyframes[0]!.transform}`)
		.sort();
	expect(moves).toEqual(["i3 translate(0px, 10px)", "i4 translate(0px, 10px)"]);
	const exit = calls.find((c) => c.options?.direction === "reverse")!;
	expect(exit.el).toBe(leaving);

	// And it's removed when its exit finishes, with nothing left to move
	calls.length = 0;
	exit.finish();
	await new Promise((resolve) => setTimeout(resolve, 0));
	expect(container.querySelector(".i2")).toBeNull();
	expect(calls).toHaveLength(0);
});
