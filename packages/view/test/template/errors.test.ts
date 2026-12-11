import { expect, test } from "vite-plus/test";
import parse from "../../src/compile/parse";
import { trimParsed } from "../helpers";

/*
test("multiple top-level elements", () => {
	const input = `
export default function Test() {
	@render {
		<div/>
		<div/>
	}
}
  `;
	const output = trimParsed(parse(input));
	const expected = {
		ok: false,
		errors: [
			{
				message: "Multiple top-level elements: div",
				start: 56,
				line: 5,
				column: 2,
			},
		],
	};
	expect(output).toEqual(expected);
});
*/

test("unclosed non-void element", () => {
	const input = `
export default function Test() {
	@render {
		<p>I must be closed!
	}
}
  `;
	const output = trimParsed(parse(input));
	const expected = {
		ok: false,
		errors: [
			{
				code: "unclosed_element",
				message: "Unclosed non-void element: p",
				startIndex: 47,
				startLine: 3,
				startChar: 2,
				endIndex: 49,
				endLine: 3,
				endChar: 4,
			},
		],
	};
	expect(output).toEqual(expected);
});

test("unclosed non-void child element", () => {
	const input = `
export default function Test() {
	@render {
		<div>
			<p>I must be closed!
			<p>I am closed</p>
		</div>
	}
}
  `;
	const output = trimParsed(parse(input));
	const expected = {
		ok: false,
		errors: [
			{
				code: "unclosed_element",
				message: "Unclosed non-void element: p",
				startIndex: 56,
				startLine: 4,
				startChar: 3,
				endIndex: 58,
				endLine: 4,
				endChar: 5,
			},
		],
	};
	expect(output).toEqual(expected);
});

//test("self-closed non-void child element", () => {
//	const input = `
//export default function Test() {
//	@render {
//		<div>
//			<p />I must be closed!
//			<p>I am closed</p>
//		</div>
//	}
//}
//  `;
//	const output = trimParsed(parse(input));
//	const expected = {
//		ok: false,
//		errors: [
//			{
//				message: "Self-closed non-void element: p",
//				start: 300,
//			},
//		],
//	};
//	expect(output).toEqual(expected);
//});

test("closed void element", () => {
	const input = `
export default function Test() {
	@render {
		<input></input>
	}
}
  `;
	const output = trimParsed(parse(input));
	const expected = {
		ok: false,
		errors: [
			{
				code: "closed_void_element",
				message: "Closed void element: input",
				startIndex: 54,
				startLine: 3,
				startChar: 9,
				endIndex: 60,
				endLine: 3,
				endChar: 15,
			},
		],
	};
	expect(output).toEqual(expected);
});

test("closed void child element", () => {
	const input = `
export default function Test() {
	@render {
		<div>
			<input></input>
		</div>
	}
}
  `;
	const output = trimParsed(parse(input));
	const expected = {
		ok: false,
		errors: [
			{
				code: "closed_void_element",
				message: "Closed void element: input",
				startIndex: 63,
				startLine: 4,
				startChar: 10,
				endIndex: 69,
				endLine: 4,
				endChar: 16,
			},
		],
	};
	expect(output).toEqual(expected);
});

test("void element with children", () => {
	const input = `
export default function Test() {
	@render {
		<input>
			<span>Hi</span>
		</input>
	}
}
  `;
	const output = trimParsed(parse(input));
	const expected = {
		ok: false,
		errors: [
			//{
			//	message: "Multiple top-level elements: span",
			//	start: 58,
			//	line: 5,
			//	column: 3,
			//},
			{
				code: "mismatched_close_tag",
				message: "Non-matching close tag: input",
				startIndex: 76,
				startLine: 5,
				startChar: 2,
				endIndex: 82,
				endLine: 5,
				endChar: 8,
			},
		],
	};
	expect(output).toEqual(expected);
});

test("child void element with children", () => {
	const input = `
export default function Test() {
	@render {
		<div>
			<input>
				<span>Hi</span>
			</input>
		</div>
	}
}
  `;

	const output = trimParsed(parse(input));
	const expected = {
		ok: false,
		errors: [
			{
				code: "mismatched_close_tag",
				message: "Non-matching close tag: input (expected div)",
				startIndex: 87,
				startLine: 6,
				startChar: 3,
				endIndex: 91,
				endLine: 6,
				endChar: 7,
			},
		],
	};
	expect(output).toEqual(expected);
});

test("non-matching close tag", () => {
	const input = `
export default function Test() {
	@render {
		<div>
			<p>What's happening here</li>
		</div>
	}
}
  `;
	const output = trimParsed(parse(input));
	const expected = {
		ok: false,
		errors: [
			{
				code: "unclosed_element",
				message: "Unclosed non-void element: p",
				startIndex: 56,
				startLine: 4,
				startChar: 3,
				endIndex: 58,
				endLine: 4,
				endChar: 5,
			},
			{
				code: "mismatched_close_tag",
				message: "Non-matching close tag: li (expected p)",
				startIndex: 80,
				startLine: 4,
				startChar: 27,
				endIndex: 82,
				endLine: 4,
				endChar: 29,
			},
		],
	};
	expect(output).toEqual(expected);
});

test("tag soup", () => {
	const input = `
export default function Test() {
	@render {
		<div>
			<p>
				<span>What's happening
			</p>
			here
			</span>
		</div>
	}
}
  `;
	const output = trimParsed(parse(input));
	const expected = {
		ok: false,
		errors: [
			{
				code: "unclosed_element",
				message: "Unclosed non-void element: span",
				startIndex: 64,
				startLine: 5,
				startChar: 4,
				endIndex: 69,
				endLine: 5,
				endChar: 9,
			},
			{
				code: "mismatched_close_tag",
				message: "Non-matching close tag: span (expected p)",
				startIndex: 106,
				startLine: 8,
				startChar: 3,
				endIndex: 108,
				endLine: 8,
				endChar: 5,
			},
		],
	};
	expect(output).toEqual(expected);
});

test("@catch without a preceding @try", () => {
	const input = `
export default function Test() {
	@render {
		@catch (err) {
			<p>No try around me</p>
		}
	}
}
  `;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	expect(output.errors.length).toBeGreaterThan(0);
	expect(output.errors[0].message).toBe("`@catch` must follow a `@try` block");
});

test("bare catch without a preceding @try", () => {
	const input = `
export default function Test() {
	@render {
		@try {
			<p>fine</p>
		} catch (err) {
			<p>caught</p>
		}
		catch (err2) {
			<p>orphaned</p>
		}
	}
}
  `;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	expect(
		output.errors.some((e) => e.message === "`@try` cannot have more than one `@catch` block"),
	).toBe(true);
});

test("unescaped literal @ in text suggests escaping", () => {
	// `<code>@for</code>` in text: the `@` scans as an operation and swallows
	// the closing tag with it. The error must point at the escaping (and not
	// just complain about the element the markup got eaten from).
	const input = `
export default function Test() {
	@render {
		<p>
			from a keyed <code>@for</code> stays alive
		</p>
	}
}
  `;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	expect(output.errors.some((e) => e.message.startsWith("Unknown operation: @for</code>"))).toBe(
		true,
	);
	expect(
		output.errors.some((e) =>
			e.message.includes("A literal '@' in text must be escaped as '&#64;'"),
		),
	).toBe(true);
});

test("unknown operation without markup keeps the plain error", () => {
	const input = `
export default function Test() {
	@render {
		@bogus (x) {
			<p>x</p>
		}
	}
}
  `;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	const errors = output.errors.filter((e) => e.message.startsWith("Unknown operation:"));
	expect(errors.length).toBe(1);
	expect(errors[0].message).toBe("Unknown operation: @bogus");
});

test("unspaced comparison does not get the escaping hint", () => {
	// `@if(a<b)` is a mistyped operation, not swallowed markup: the `<` sits
	// mid-expression rather than glued right after the operation word
	const input = `
export default function Test() {
	@render {
		@if(a<b) {
			<p>x</p>
		}
	}
}
  `;
	const output = trimParsed(parse(input));
	expect(output.ok).toBe(false);
	const errors = output.errors.filter((e) => e.message.startsWith("Unknown operation:"));
	expect(errors.length).toBe(1);
	expect(errors[0].message).toBe("Unknown operation: @if(a<b)");
	expect(errors[0].message).not.toContain("&#64;");
});
