import { expect, test } from "vite-plus/test";
import parse from "../../src/compile/parse";

const component = `
export default function Test() {
	@render {
		<div />
	}
}
`;

test("importing a type the compiler imports is an error at the import", () => {
	const input = `import { mount, type SlotRender } from "@torpor/view";\n${component}`;
	const output = parse(input);
	expect(output.ok).toBe(false);
	expect(output.errors.length).toBe(1);
	expect(output.errors[0].message).toBe(
		"Torpor's compiled code imports `SlotRender` itself, so importing it here declares it twice. Import it under another name, like `type SlotRender as MySlotRender`.",
	);
	const start = input.indexOf("SlotRender");
	expect(output.errors[0].startIndex).toBe(start);
	expect(output.errors[0].endIndex).toBe(start + "SlotRender".length);
});

test("importing a primitive the compiler imports is an error", () => {
	const input = `import { $watch } from "@torpor/view";\n${component}`;
	const output = parse(input);
	expect(output.ok).toBe(false);
	expect(output.errors[0].message).toBe(
		"Torpor imports `$watch` into compiled components wherever it's used, so importing it here declares it twice. Remove it from this import.",
	);
	expect(output.errors[0].startIndex).toBe(input.indexOf("$watch"));
});

test("an aliased import doesn't collide", () => {
	const input = `import { type SlotRender as Fill, mount } from "@torpor/view";\nimport type { SlotRender as Other } from "./types";\n${component}`;
	expect(parse(input).ok).toBe(true);
});

test("an alias that is a compiler name collides", () => {
	const input = `import type { Render as SlotRender } from "./types";\n${component}`;
	const output = parse(input);
	expect(output.ok).toBe(false);
	expect(output.errors[0].startIndex).toBe(input.lastIndexOf("SlotRender"));
});

test("a compiler name in a string or comment isn't an import", () => {
	const input = `// import { SlotRender } from "@torpor/view";\nconst s = 'import { $watch } from "x"';\n${component}`;
	expect(parse(input).ok).toBe(true);
});
