import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, expect, test } from "vite-plus/test";
import { createFetchHandler } from "../src/createFetchHandler";

let server: Server | undefined;

afterEach(() => {
	server?.close();
	server = undefined;
});

/** Serves one response through the adapter, and fetches it. */
async function serve(makeResponse: () => Response): Promise<globalThis.Response> {
	server = createServer(createFetchHandler(() => makeResponse()));
	await new Promise<void>((resolve) => server!.listen(0, resolve));
	const { port } = server.address() as AddressInfo;
	return await fetch(`http://localhost:${port}/`, { redirect: "manual" });
}

test("Response.json sends its body", async () => {
	const res = await serve(() => Response.json({ ok: true }, { status: 201 }));
	expect(res.status).toBe(201);
	expect(res.headers.get("Content-Type")).toContain("application/json");
	expect(await res.json()).toEqual({ ok: true });
});

test("Response.redirect sends its location", async () => {
	const res = await serve(() => Response.redirect("http://localhost/elsewhere", 303));
	expect(res.status).toBe(303);
	expect(res.headers.get("Location")).toBe("http://localhost/elsewhere");
});

test("constructed bodies are sent", async () => {
	expect(await (await serve(() => new Response("text"))).text()).toBe("text");
	expect(await (await serve(() => new Response(new Blob(["blob"])))).text()).toBe("blob");
	expect(await (await serve(() => new Response(new URLSearchParams({ a: "1" })))).text()).toBe(
		"a=1",
	);
	// A view sends only its own bytes, not its whole buffer
	const bytes = new TextEncoder().encode("xxviewxx");
	expect(await (await serve(() => new Response(bytes.subarray(2, 6)))).text()).toBe("view");
	expect(await (await serve(() => new Response(new DataView(bytes.buffer, 2, 4)))).text()).toBe(
		"view",
	);
});

test("FormData is sent as multipart", async () => {
	const form = new FormData();
	form.append("name", "torpor");
	const res = await serve(() => new Response(form));
	expect(res.headers.get("Content-Type")).toContain("multipart/form-data");
	expect((await res.formData()).get("name")).toBe("torpor");
});

test("streams and empty bodies are sent", async () => {
	const stream = new ReadableStream({
		start(controller) {
			controller.enqueue(new TextEncoder().encode("a"));
			controller.enqueue(new TextEncoder().encode("b"));
			controller.close();
		},
	});
	expect(await (await serve(() => new Response(stream))).text()).toBe("ab");

	const empty = await serve(() => new Response(null, { status: 204 }));
	expect(empty.status).toBe(204);
	expect(await empty.text()).toBe("");
});

test("every Set-Cookie header is sent", async () => {
	const res = await serve(() => {
		const headers = new Headers({ "Content-Type": "text/plain" });
		headers.append("Set-Cookie", "session=; Max-Age=0; Path=/");
		headers.append("Set-Cookie", "flash=bye; Path=/");
		return new Response("ok", { headers });
	});
	expect(res.headers.getSetCookie()).toEqual(["session=; Max-Age=0; Path=/", "flash=bye; Path=/"]);
	expect(res.headers.get("Content-Type")).toBe("text/plain");
});
