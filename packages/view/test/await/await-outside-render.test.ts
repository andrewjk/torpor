import { expect, test } from "vite-plus/test";
import runServerAwait from "../../src/ssr/runServerAwait";
import { serverFlush } from "../../src/ssr/serverSentinels";

test("an @await boundary outside a component render throws", () => {
	let rendered = false;
	const content = async () => {
		rendered = true;
		return { body: "<p>content</p>", head: "" };
	};
	expect(() => runServerAwait("a", content, null)).toThrow(
		"An @await boundary was rendered outside a component render",
	);
	// Nothing was started for it
	expect(rendered).toBe(false);
});

test("inside a component render, it's replaced with its HTML", async () => {
	const html = await serverFlush(async () => {
		const boundary = runServerAwait("a", async () => ({ body: "<p>content</p>", head: "" }), null);
		return { body: `<div>${(boundary as { body: string }).body}</div>`, head: "" };
	});
	// (Here, its `with` branch, as a bare call has no render start time)
	expect(html.body).toBe("<div><![><!]><!></div>");
});
