import { queryByText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import { node } from "@torpor/adapter-node";
import { Site } from "@torpor/build";
import { runTest, testClient } from "@torpor/build/test";
import path from "node:path";
import { beforeAll, expect, test } from "vite-plus/test";

const site: Site = new Site();
site.root = path.join(import.meta.dirname, "..");
site.adapter = node;

beforeAll(async () => {
	await site.addRouteFolder("./src/routes");
});

test("todos page", async () => {
	const response = await runTest(site, "/todos");
	const div = document.createElement("div");
	div.innerHTML = await response.text();
	expect(queryByText(div, "Remote functions")).not.toBeNull();
});

test("todos api", async () => {
	const client = testClient(site);
	const list = async () => (await (await client.get("/api/todos")).json()) as any[];
	const before = await list();

	const added = await client.post("/api/todos", { json: { text: "Write a test" } });
	expect(added.status).toBe(201);
	const todo = await added.json();
	expect(await list()).toHaveLength(before.length + 1);

	expect((await client.post("/api/todos", { json: { text: "  " } })).status).toBe(422);
	expect((await client.post("/api/todos", { json: { text: "This will fail" } })).status).toBe(422);

	const changed = await client.patch(`/api/todos/${todo.id}`, { json: { done: true } });
	expect(await changed.json()).toMatchObject({ id: todo.id, done: true });

	expect((await client.del(`/api/todos/${todo.id}`)).status).toBe(200);
	expect((await client.del(`/api/todos/${todo.id}`)).status).toBe(404);
	expect(await list()).toHaveLength(before.length);
}, 20_000);
