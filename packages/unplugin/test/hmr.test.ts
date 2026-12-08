import { expect, test } from "vite-plus/test";
import { unpluginFactory } from "../src/index";

const source = `
export default function Counter() {
	let $state = $watch({ count: 0 });
	@render {
		<Label count={$state.count} />
	}
}

function Label($props: { count: number }) {
	@render {
		<p>{$props.count}</p>
	}
}
`;

async function transform(config: Record<string, any>, ssr = false, code = source) {
	const plugin = unpluginFactory(undefined, { framework: "vite" } as any) as any;
	plugin.vite.configResolved({ server: {}, ...config });
	const result = await plugin.transform(code, "/src/Counter.torp", { ssr });
	return result.code as string;
}

test("hmr -- the dev server's client build rebinds components and accepts updates", async () => {
	const code = await transform({ command: "serve", mode: "development" });
	expect(code).toContain("t_hmr_script_end()");
	expect(code).toContain('Counter = __t_hmr_wrap("/src/Counter.torp#Counter", Counter)');
	expect(code).toContain('Label = __t_hmr_wrap("/src/Counter.torp#Label", Label)');
	expect(code).toContain("import.meta.hot.accept(");
	expect(code).toContain('__t_hmr_apply(["/src/Counter.torp#Counter", "/src/Counter.torp#Label"])');
});

test("hmr -- not in builds, SSR, tests, or with hmr disabled", async () => {
	for (const code of [
		await transform({ command: "build", mode: "production" }),
		await transform({ command: "serve", mode: "development" }, true),
		await transform({ command: "serve", mode: "test" }),
		await transform({ command: "serve", mode: "development", server: { hmr: false } }),
	]) {
		expect(code).not.toContain("t_hmr");
		expect(code).not.toContain("import.meta.hot");
	}
});

test("hmr -- a module with other exports rebinds but doesn't accept its own updates", async () => {
	const code = await transform(
		{ command: "serve", mode: "development" },
		false,
		`export const answer = 42;\n` + source,
	);
	expect(code).toContain("__t_hmr_wrap(");
	expect(code).not.toContain("import.meta.hot.accept(");
});
