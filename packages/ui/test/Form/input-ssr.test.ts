import { expect, test } from "vite-plus/test";
import TypedInputTest from "./components/TypedInputTest.torp";

const ssr = TypedInputTest as unknown as (
	props?: Record<string, any>,
) => Promise<{ body: string; head: string }>;

test("SSR renders an Input's type", async () => {
	const { body } = await ssr({});

	expect(body).toContain('type="number"');
	expect(body).not.toContain("getType");
});
