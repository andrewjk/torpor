import { expect, test } from "vite-plus/test";
import torpor, { shouldTransform } from "../src/index";

const source = `
export default function Chart() {
	@render {
		<p>chart</p>
	}
}
`;

async function transform(ssr: boolean) {
	const plugin = torpor() as any;
	plugin.configResolved({ root: "/site", command: "build", mode: "production", server: {} });
	const result = await plugin.transform(source, "/site/src/views/Chart.torp", { ssr });
	return result.code as string;
}

test("server components are tagged with their source path, relative to the root", async () => {
	expect(await transform(true)).toContain(
		'Chart[Symbol.for("torp.Source")] = "src/views/Chart.torp";',
	);
});

test("client components aren't tagged", async () => {
	expect(await transform(false)).not.toContain("torp.Source");
});

test("?raw and other asset imports of .torp files aren't transformed", () => {
	expect(shouldTransform("/site/src/views/Chart.torp?raw")).toBe(false);
	expect(shouldTransform("/site/src/views/Chart.torp?url")).toBe(false);
	expect(shouldTransform("/site/src/views/Chart.torp")).toBe(true);
	expect(shouldTransform("/site/src/views/Chart.torp?client")).toBe(true);
});
