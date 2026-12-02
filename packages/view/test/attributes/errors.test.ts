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

test("an element binding that the element doesn't support", () => {
	const input = `
export default function Test() {
	let $state = $watch({ name: "" });

	@render {
		<input &name={$state.name} />
		<input &{$state.name} />
		<input &value={$state.name} &checked={$state.name} />
		<my-widget &name={$state.name} />
	}
}
`;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	const message = (tag: string) =>
		`Unknown binding on <${tag}>: &name. Elements support &value, &checked, &group, &ref`;
	expect(output.errors.map((error) => error.message)).toEqual([
		message("input"),
		message("input"),
		message("my-widget"),
	]);
});

test("a component accepts any binding", () => {
	const input = `
export default function Test() {
	let $state = $watch({ name: "" });

	@render {
		<Child &name={$state.name} &{$state.name} />
	}
}

function Child() {
	@render {
		<input &value={$props.name} />
	}
}
`;
	const output = trimParsed(parse(input));
	expect(output.errors).toEqual([]);
});
