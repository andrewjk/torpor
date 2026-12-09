import { queryByText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import { node } from "@torpor/adapter-node";
import { Site } from "@torpor/build";
import { ServerEvent } from "@torpor/build/server";
import { runTest } from "@torpor/build/test";
import path from "node:path";
import { beforeAll, expect, test } from "vite-plus/test";

const site: Site = new Site();
site.root = path.join(import.meta.dirname, "..");
site.adapter = node;

beforeAll(async () => {
	await site.addRouteFolder("./src/routes");
});

function call(route: string, method: string, body?: object): Promise<Response> {
	const request = new Request(`http://localhost${route}`, {
		method,
		headers: body ? { "Content-Type": "application/json" } : undefined,
		body: body ? JSON.stringify(body) : undefined,
	});
	return runTest(site, route, new ServerEvent(request));
}

test("todos page", async () => {
	const response = await runTest(site, "/todos");
	const div = document.createElement("div");
	div.innerHTML = await response.text();
	expect(queryByText(div, "Remote functions")).not.toBeNull();
});

test("todos api", async () => {
	const list = async () => (await (await call("/api/todos", "GET")).json()) as any[];
	const before = await list();

	const added = await call("/api/todos", "POST", { text: "Write a test" });
	expect(added.status).toBe(201);
	const todo = await added.json();
	expect(await list()).toHaveLength(before.length + 1);

	expect((await call("/api/todos", "POST", { text: "  " })).status).toBe(422);
	expect((await call("/api/todos", "POST", { text: "This will fail" })).status).toBe(422);

	const changed = await call(`/api/todos/${todo.id}`, "PATCH", { done: true });
	expect(await changed.json()).toMatchObject({ id: todo.id, done: true });

	expect((await call(`/api/todos/${todo.id}`, "DELETE")).status).toBe(200);
	expect((await call(`/api/todos/${todo.id}`, "DELETE")).status).toBe(404);
	expect(await list()).toHaveLength(before.length);
}, 20_000);
