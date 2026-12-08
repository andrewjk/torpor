import { expect, test } from "vite-plus/test";
import { unpluginFactory } from "../src/index";

const source = `
export default function Chart() {
	@render {
		<p>chart</p>
	}
}
`;

async function transform(ssr: boolean) {
	const plugin = unpluginFactory(undefined, { framework: "vite" } as any) as any;
	plugin.vite.configResolved({ root: "/site", command: "build", mode: "production", server: {} });
	const result = await plugin.transform(source, "/site/src/views/Chart.torp", { ssr });
	return result.code as string;
}

test("server components are tagged with their source path, relative to the root", async () => {
	expect(await transform(true)).toContain(
		'Chart[Symbol.for("torp.source")] = "src/views/Chart.torp";',
	);
});

test("client components aren't tagged", async () => {
	expect(await transform(false)).not.toContain("torp.source");
});

test("?raw and other asset imports of .torp files aren't transformed", () => {
	const plugin = unpluginFactory(undefined, { framework: "vite" } as any) as any;
	expect(plugin.transformInclude("/site/src/views/Chart.torp?raw")).toBe(false);
	expect(plugin.transformInclude("/site/src/views/Chart.torp?url")).toBe(false);
	expect(plugin.transformInclude("/site/src/views/Chart.torp")).toBe(true);
	expect(plugin.transformInclude("/site/src/views/Chart.torp?client")).toBe(true);
});
