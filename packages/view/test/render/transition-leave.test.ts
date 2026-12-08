import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { $watch } from "../../src";
import unmount from "../../src/render/unmount";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

const source = `
export default function TransitionLeave($props: any) {
	function fade() { return { keyframes: [{ opacity: 0 }, { opacity: 1 }] }; }
	function out() { return { keyframes: [{ opacity: 1 }, { opacity: 0 }] }; }
	@render {
		<ul>
			@for (let n of $props.items) {
				@key = n
				<li class={"i" + n} transition-out={out}>{n}</li>
			}
		</ul>
		@if ($props.show) {
			<p class="out" transition-out={out}>out</p>
			<p class="both" transition={fade}>both</p>
			@if ($props.inner) {
				<p class="inner" transition-out={out}>inner</p>
			}
		}
	}
}
`;

interface FakeAnimation {
	el: Element;
	direction: string;
	playState: string;
	effect: { target: Element };
	finish: () => void;
	finished: Promise<void>;
	cancel: ReturnType<typeof vi.fn>;
	reverse: ReturnType<typeof vi.fn>;
	play: () => void;
	timeline: unknown;
}

let animations: FakeAnimation[];
let original: unknown;

beforeEach(() => {
	animations = [];
	original = Object.getOwnPropertyDescriptor(Element.prototype, "animate")?.value;
	Element.prototype.animate = function (this: Element, _keyframes: unknown, options: any) {
		let finish!: () => void;
		const finished = new Promise<void>((resolve) => (finish = resolve));
		const animation: FakeAnimation = {
			el: this,
			direction: options?.direction ?? "normal",
			playState: "running",
			effect: { target: this },
			finish: () => {
				animation.playState = "finished";
				finish();
			},
			finished,
			cancel: vi.fn(),
			reverse: vi.fn(),
			play: () => {},
			timeline: null,
		};
		animations.push(animation);
		return animation;
	} as unknown as Element["animate"];
});

afterEach(() => {
	if (original === undefined) {
		delete (Element.prototype as { animate?: unknown }).animate;
	} else {
		Element.prototype.animate = original as Element["animate"];
	}
});

async function mountIt(state: Record<string, any> = {}) {
	const component = await importComponent(import.meta.filename, source, "client");
	const container = document.createElement("div");
	const $props = $watch({ items: [1, 2, 3], show: true, inner: true, ...state });
	mountComponent(container, component, $props);
	return { container, $props };
}

const exits = () => animations.filter((a) => a.direction === "reverse");
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test("a leaving list item stays until its exit transition finishes", async () => {
	const { container, $props } = await mountIt();
	$props.items = [2, 3];

	expect(container.querySelector(".i1")).not.toBeNull();
	expect(exits().map((a) => a.el.className)).toEqual(["i1"]);

	exits()[0]!.finish();
	await settle();
	expect(container.querySelector(".i1")).toBeNull();
	expect(container.querySelectorAll("li")).toHaveLength(2);
});

test("a removed @if branch stays until its exit transitions finish", async () => {
	const { container, $props } = await mountIt();
	// The `transition` element's enter has finished, so it plays its exit
	for (const a of animations) a.finish();
	animations.length = 0;

	$props.show = false;
	expect(
		exits()
			.map((a) => a.el.className)
			.sort(),
	).toEqual(["both", "out"]);
	expect(container.querySelector(".out")).not.toBeNull();

	// The nested @if's element only plays its exit when that @if removes it
	expect(exits().some((a) => a.el.className === "inner")).toBe(false);

	for (const a of exits()) a.finish();
	await settle();
	expect(container.querySelector(".out")).toBeNull();
	expect(container.querySelector(".both")).toBeNull();
	expect(container.querySelector(".inner")).toBeNull();
});

test("an element still entering reverses its enter instead of starting its exit", async () => {
	const { container, $props } = await mountIt();
	const enter = animations.find((a) => a.el.className === "both")!;
	expect(enter.playState).toBe("running");

	$props.show = false;
	expect(exits().some((a) => a.el.className === "both")).toBe(false);
	expect(enter.reverse).toHaveBeenCalled();
	expect(container.querySelector(".both")).not.toBeNull();
});

test("exit transitions don't play when the app is unmounted", async () => {
	const { container } = await mountIt();
	animations.length = 0;
	unmount(container);
	expect(exits()).toHaveLength(0);
	expect(container.childNodes).toHaveLength(0);
});
