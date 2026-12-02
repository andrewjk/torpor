import { expect, test } from "vite-plus/test";
import parse from "../../src/compile/parse";
import { trimParsed } from "../helpers";

test("unfinished tag", () => {
	const input = `
export default function Test() {
	@render {
		<div>
			<a
		</div>
	}
}
`;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	expect(output.errors.length).toBe(1);
	expect(output.errors[0].message).toBe("Unclosed non-void element: a");
});

test("unclosed template literal attribute", () => {
	const input = `
export default function Test() {
	@render {
		<a title=\`hello />
	}
}
`;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	expect(output.errors.map((error) => error.message)).toContain(
		"Unclosed template literal in attribute",
	);
});

test("unfinished tag with attribute", () => {
	const input = `
export default function Test() {
	@render {
		<div>
			<a b
		</div>
	}
}
`;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	expect(output.errors.length).toBe(1);
	expect(output.errors[0].message).toBe("Unclosed non-void element: a");
});

test("a binding without a value", () => {
	const input = `
export default function Test() {
	@render {
		<Child &value />
		<input &value>
	}
}
`;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	expect(
		output.errors.map((error) => error.message).filter((message) => message.includes("binding")),
	).toEqual([
		"A binding needs a value e.g. `&value={$state.value}` or `&{$state.value}`",
		"A binding needs a value e.g. `&value={$state.value}` or `&{$state.value}`",
	]);
});

test("a binding shortcut can't be a spread", () => {
	const input = `
export default function Test() {
	@render {
		<Child &{...rest} />
	}
}
`;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	expect(output.errors.map((error) => error.message)).toContain("A binding can't be a spread");
});
