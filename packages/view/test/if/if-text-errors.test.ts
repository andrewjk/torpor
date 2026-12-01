import { expect, test } from "vite-plus/test";
import parse from "../../src/compile/parse";
import { trimParsed } from "../helpers";

test("text in a control block is the only error", () => {
	const input = `
export default function Test() {
	@render {
		<div>
			@if (true) {
				hello
			}
		</div>
	}
}
`;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	expect(output.errors.map((error) => error.message)).toEqual([
		"Unexpected token in control block: h",
	]);
});

test("an interpolation in a control block inside a slot is the only error", () => {
	const input = `
import Child from "./Child.torp";

export default function Test() {
	@render {
		<Child>
			<slot>
				@if (true) {
					{text}
				}
			</slot>
		</Child>
	}
}
`;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	expect(output.errors.map((error) => error.message)).toEqual([
		"Unexpected token in control block: {",
	]);
});

test("an apostrophe in the text doesn't swallow the rest", () => {
	const input = `
export default function Test() {
	@render {
		<div>
			@if (true) {
				don't {name}
			}
		</div>
	}
}
`;
	const output = trimParsed(parse(input));
	expect(output.errors.map((error) => error.message)).toEqual([
		"Unexpected token in control block: d",
	]);
});
