import { expect, test } from "vite-plus/test";
import importComponent from "../importComponent";

// Two server renders running at once, each rendering a child component (which
// the render awaits) before an `@await` boundary: each boundary must belong to
// its own render, whichever render was started last
const source = `
export default function ServerAwaitConcurrent($props: { name: string, delay: number }) {
	let $state = $watch({
		get data() {
			return $async(() => new Promise((resolve) => {
				setTimeout(() => resolve("data " + $props.name), $props.delay);
			}), { source: "server" });
		},
	});

	@render {
		<Child name={$props.name} />
		@await {
			<p>Result: {$state.data}</p>
		} with {
			<p>Loading...</p>
		}
	}
}

function Child($props: { name: string }) {
	@render {
		<h1>{$props.name}</h1>
	}
}
`;

test("concurrent server renders keep their own @await boundaries", async () => {
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	const [a, b] = await Promise.all([
		serverComponent({ name: "a", delay: 20 }),
		serverComponent({ name: "b", delay: 5 }),
	]);
	expect(a.body).toContain("Result: data a");
	expect(a.body).not.toContain("<!--t-aw:");
	expect(b.body).toContain("Result: data b");
	expect(b.body).not.toContain("<!--t-aw:");
});
