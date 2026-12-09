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

test("a call in shorthand attribute position", () => {
	const input = `
export default function Test() {
	@render {
		<input {getType()} />
		<input {a + b} />
		<Child &{getValue()} />
	}
}

function Child() {
	@render {
		<input />
	}
}
`;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	const message = (code: string) =>
		`A shorthand attribute must be a name or a property read (e.g. \`{width}\` or \`{$state.width}\`), not \`${code}\`. Use \`name={...}\` for other values`;
	expect(output.errors.map((error) => error.message)).toEqual([
		message("getType()"),
		message("a + b"),
		message("getValue()"),
	]);
});

test("shorthand attributes from names and property reads", () => {
	const input = `
export default function Test() {
	let $state = $watch({ width: 1, value: "" });

	@render {
		<input {width} {$state.width} {$props?.id} {$state.width!} { $state.title } &{$state.value} />
	}
}
`;
	const output = trimParsed(parse(input));
	expect(output.errors).toEqual([]);
	const element = output.template!.components[0].markup!.children.find(
		(node: any) => node.tagName === "input",
	) as any;
	const attributes = element.attributes;
	expect(attributes.map((a: any) => [a.name, a.value])).toEqual([
		["width", "width"],
		["width", "$state.width"],
		["id", "$props?.id"],
		["width", "$state.width!"],
		["title", "$state.title"],
		["&value", "$state.value"],
	]);
});
