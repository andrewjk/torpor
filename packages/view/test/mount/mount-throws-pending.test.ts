import { expect, test } from "vite-plus/test";
import hydrate from "../../src/render/hydrate";
import context from "../../src/render/context";
import mount from "../../src/render/mount";
import unmount from "../../src/render/unmount";
import importComponent from "../importComponent";

// A render that throws after queuing mount callbacks mustn't leave them to run
// in the next mount
const source = `
export default function MountThrowsPending($props: { log: string[], shouldThrow: boolean }) {
	$onmount(() => {
		$props.log.push("mounted " + ($props.shouldThrow ? "thrower" : "good"));
	});
	@render {
		<p onmount={() => { $props.log.push("p " + ($props.shouldThrow ? "thrower" : "good")) }}>ok</p>
		<Child shouldThrow={$props.shouldThrow} />
	}
}

function Child($props: { shouldThrow: boolean }) {
	if ($props.shouldThrow) throw new Error("boom");
	@render {
		<span>child</span>
	}
}
`;

test("a mount that throws drops the mount callbacks it queued", async () => {
	const log: string[] = [];
	const component = await importComponent(import.meta.filename, source, "client");

	const container = document.createElement("div");
	document.body.appendChild(container);
	expect(() => mount(container, component, { log, shouldThrow: true })).toThrow("boom");
	expect(context.mountEffects).toHaveLength(0);

	const other = document.createElement("div");
	document.body.appendChild(other);
	mount(other, component, { log, shouldThrow: false });

	expect(other.querySelector("span")!.textContent).toBe("child");
	expect(log).toContain("p good");
	expect(log).toContain("mounted good");
	expect(log.some((entry) => entry.endsWith("thrower"))).toBe(false);

	unmount(other);
	container.remove();
	other.remove();
});

test("a hydration that throws leaves the render context clean", async () => {
	const log: string[] = [];
	const component = await importComponent(import.meta.filename, source, "client");

	const server = await importComponent(import.meta.filename, source, "server");

	// The server rendered fine, but the client throws while hydrating
	const container = document.createElement("div");
	document.body.appendChild(container);
	container.innerHTML = (await server({ log: [], shouldThrow: false })).body;
	expect(() => hydrate(container, component, { log, shouldThrow: true })).toThrow("boom");
	expect(context.hydrationNode).toBeNull();
	expect(context.rootRegion).toBeNull();
	expect(context.mountEffects).toHaveLength(0);

	// A later mount isn't treated as hydrating, and doesn't run the callbacks
	// the failed hydration queued
	const other = document.createElement("div");
	document.body.appendChild(other);
	mount(other, component, { log, shouldThrow: false });

	expect(other.querySelector("span")!.textContent).toBe("child");
	expect(log.some((entry) => entry.endsWith("thrower"))).toBe(false);

	unmount(other);
	container.remove();
	other.remove();
});
