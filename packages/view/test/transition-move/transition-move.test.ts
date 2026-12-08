import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { $watch } from "../../src";
import devContext from "../../src/dev/devContext";
import context from "../../src/render/context";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

const source = `
export default function TransitionMove($props: any) {
	@render {
		<ul>
			@for (let n of $props.items) {
				@key = n
				<li class={"i" + n} transition-move={n === 4 ? 1000 : undefined}>
					{n}
					@if ($props.show) {
						<b class={"b" + n} transition-move={{ duration: 50, easing: "linear" }}>{n}</b>
					}
				</li>
			}
		</ul>
		<p class="plain" transition-move>Not in a list</p>
	}
}
`;

// jsdom has no layout: put each list element 10px below the one before it,
// by its (or its <li>'s) position in the list
function fakeRect(this: Element): DOMRect {
	const li = this.closest("li") ?? this;
	const index = li.parentElement ? Array.from(li.parentElement.children).indexOf(li) : 0;
	return { top: index * 10, left: 0, width: 100, height: 10 } as DOMRect;
}

let animate: ReturnType<typeof vi.fn>;
let warn: ReturnType<typeof vi.spyOn>;
let original: { animate: unknown; rect: unknown };

beforeEach(() => {
	original = {
		animate: Object.getOwnPropertyDescriptor(Element.prototype, "animate")?.value,
		rect: Object.getOwnPropertyDescriptor(Element.prototype, "getBoundingClientRect")?.value,
	};
	animate = vi.fn(function () {
		return { cancel: vi.fn(), finished: Promise.resolve() };
	});
	Element.prototype.animate = animate as unknown as Element["animate"];
	Element.prototype.getBoundingClientRect = fakeRect;
	warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
	if (original.animate === undefined) {
		delete (Element.prototype as { animate?: unknown }).animate;
	} else {
		Element.prototype.animate = original.animate as Element["animate"];
	}
	Element.prototype.getBoundingClientRect = original.rect as Element["getBoundingClientRect"];
	warn.mockRestore();
});

// The classes of the elements that were animated, with how far they moved
function moves() {
	return animate.mock.calls.map((call, i) => {
		const keyframes = call[0] as Keyframe[];
		return `${(animate.mock.contexts[i] as Element).className} ${keyframes[0]!.transform}`;
	});
}

async function mountList() {
	const component = await importComponent(import.meta.filename, source, "client");
	const container = document.createElement("div");
	const $props = $watch({ items: [1, 2, 3, 4], show: true });
	mountComponent(container, component, $props);
	return { container, $props };
}

test("transition-move animates reordered items from where they were", async () => {
	const { container, $props } = await mountList();
	expect(animate).not.toHaveBeenCalled();
	expect(context.measureMoves).not.toBeNull();

	$props.items = [4, 2, 3, 1];
	expect(container.querySelector("ul")!.textContent!.replace(/\s+/g, "")).toBe("44223311");

	// 4 and 1 swapped places (3 rows of 10px); 2 and 3 didn't move
	expect(moves().sort()).toEqual([
		"b1 translate(0px, -30px)",
		"b4 translate(0px, 30px)",
		"i1 translate(0px, -30px)",
		"i4 translate(0px, 30px)",
	]);

	// To its place, added to any transform it already has
	const keyframes = animate.mock.calls[0]![0] as Keyframe[];
	expect(keyframes[1]).toEqual({ transform: "translate(0, 0)" });
});

test("transition-move takes a duration or animation options", async () => {
	const { $props } = await mountList();
	$props.items = [4, 2, 3, 1];

	const options = new Map(
		animate.mock.calls.map((call, i) => [
			(animate.mock.contexts[i] as Element).className,
			call[1] as KeyframeAnimationOptions,
		]),
	);
	expect(options.get("i1")).toMatchObject({
		duration: 300,
		easing: "ease-in-out",
		composite: "add",
	});
	expect(options.get("i4")).toMatchObject({ duration: 1000 });
	expect(options.get("b1")).toMatchObject({ duration: 50, easing: "linear" });
});

test("transition-move animates items that shift when others are added or removed", async () => {
	const { $props } = await mountList();

	// Removing the first item moves the rest up a row
	$props.items = [2, 3, 4];
	expect(
		moves()
			.filter((m) => m.startsWith("i"))
			.sort(),
	).toEqual(["i2 translate(0px, 10px)", "i3 translate(0px, 10px)", "i4 translate(0px, 10px)"]);

	// Adding one at the start moves them back down; the new item isn't moved
	animate.mockClear();
	$props.items = [5, 2, 3, 4];
	expect(
		moves()
			.filter((m) => m.startsWith("i"))
			.sort(),
	).toEqual(["i2 translate(0px, -10px)", "i3 translate(0px, -10px)", "i4 translate(0px, -10px)"]);
});

test("transition-move stops a running move before starting the next", async () => {
	const { $props } = await mountList();
	$props.items = [4, 2, 3, 1];
	const first = animate.mock.results.find(
		(_r, i) => (animate.mock.contexts[i] as Element).className === "i4",
	)!.value as { cancel: ReturnType<typeof vi.fn> };

	$props.items = [1, 2, 3, 4];
	expect(first.cancel).toHaveBeenCalled();
});

test("transition-move forgets elements whose @if branch was cleared", async () => {
	const { $props } = await mountList();
	$props.show = false;
	$props.items = [4, 2, 3, 1];
	expect(moves().sort()).toEqual(["i1 translate(0px, -30px)", "i4 translate(0px, 30px)"]);

	// And animates the new ones when the branch comes back
	$props.show = true;
	animate.mockClear();
	$props.items = [1, 2, 3, 4];
	expect(
		moves()
			.filter((m) => m.startsWith("b"))
			.sort(),
	).toEqual(["b1 translate(0px, 30px)", "b4 translate(0px, -30px)"]);
});

test("transition-move warns outside a keyed list item, in dev", async () => {
	const prev = devContext.enabled;
	devContext.enabled = true;
	try {
		await mountList();
	} finally {
		devContext.enabled = prev;
	}
	expect(warn).toHaveBeenCalledWith(expect.stringContaining("transition-move only animates"));
});

test("transition-move isn't rendered as an attribute", async () => {
	const { container } = await mountList();
	expect(container.innerHTML).not.toContain("transition-move");

	const server = await importComponent(import.meta.filename, source, "server");
	const { body } = await server({ items: [1, 2], show: true });
	expect(body).toContain("<li");
	expect(body).not.toContain("transition-move");
});
