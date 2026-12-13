import { expect, test, vi } from "vite-plus/test";
import torpor from "../src/index";

// Text straight inside a control block, which is a compile error
const source = `
export default function Safety($props: { x: boolean }) {
	@render {
		<p>
			@if ($props.x) {
				· <a href="/x">Open</a>
			}
		</p>
	}
}
`;

function plugin(command: "build" | "serve") {
	const plugin = torpor() as any;
	plugin.configResolved({
		command,
		mode: command === "build" ? "production" : "development",
		server: {},
	});
	return plugin;
}

test("a build fails on a compile error", () => {
	const build = plugin("build");
	expect(() => build.transform(source, "/src/Safety.torp?v=1", {})).toThrow(
		/Error in \/src\/Safety\.torp:\n6,4: Unexpected token in control block: · \[unexpected_control_token\]\n {2}See https:\/\/torpor\.dev\/docs\/compiler-errors#unexpected_control_token/,
	);
});

test("the dev server shows it in the page instead", async () => {
	const log = vi.spyOn(console, "log").mockImplementation(() => {});
	const result = await plugin("serve").transform(source, "/src/Safety.torp", {});
	expect(result.code).toContain("Unexpected token in control block");
	log.mockRestore();
});
