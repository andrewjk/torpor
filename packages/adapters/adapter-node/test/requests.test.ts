import type { Server } from "node:http";
import net, { type AddressInfo } from "node:net";
import { afterEach, expect, test } from "vite-plus/test";
import createNodeServer from "../src/createNodeServer";
import type { RequestOptions } from "../src/nodeMessageToRequest";

let server: Server | undefined;

afterEach(() => {
	server?.close();
	server = undefined;
});

/** Starts a server that answers with the url it was asked for. */
async function listen(
	options?: RequestOptions,
	handler: (request: Request) => Response = (request) => new Response(request.url),
): Promise<number> {
	server = createNodeServer(handler, options);
	await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
	return (server.address() as AddressInfo).port;
}

/** Sends raw text to the server, and returns everything it sends back. */
function send(port: number, text: string): Promise<string> {
	return new Promise((resolve, reject) => {
		const socket = net.connect(port, "127.0.0.1", () => socket.write(text));
		let data = "";
		socket.on("data", (chunk) => (data += chunk));
		socket.on("close", () => resolve(data));
		socket.on("error", reject);
	});
}

const get = (host: string, path = "/page") =>
	`GET ${path} HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`;

test("a request's url has its host", async () => {
	const port = await listen();
	expect(await send(port, get("example.com:8080"))).toContain("http://example.com:8080/page");
	expect(await send(port, get("[::1]:8080"))).toContain("http://[::1]:8080/page");
});

test("a Host header that isn't a host gets a 400", async () => {
	let handled = 0;
	const port = await listen(undefined, () => {
		handled++;
		return new Response("ok");
	});
	// (Each would otherwise change the url the site sees: its path, or where it goes)
	for (const host of ["example.com/admin?x=", "user@example.com", "example.com#x", "a b", ""]) {
		expect(await send(port, get(host, "/public"))).toMatch(/^HTTP\/1\.1 400 /);
	}
	expect(handled).toBe(0);
});

test("with an origin, urls have it whatever the Host header says", async () => {
	const port = await listen({ origin: "https://example.com/" });
	expect(await send(port, get("internal:3000", "/page?a=1"))).toContain(
		"https://example.com/page?a=1",
	);
	expect(await send(port, get("evil.example/x?"))).toContain("https://example.com/page");
	expect(() => createNodeServer(() => new Response(), { origin: "example.com" })).toThrow(
		"isn't an origin",
	);
});

test("with a protocol, urls have it and the request's host", async () => {
	const port = await listen({ protocol: "https" });
	expect(await send(port, get("example.com"))).toContain("https://example.com/page");
});

test("a refused upgrade is a whole response, with its body after the headers", async () => {
	const port = await listen(
		undefined,
		() =>
			new Response("X-Injected: yes", { status: 400, headers: { "Content-Type": "text/plain" } }),
	);
	const response = await send(
		port,
		"GET /socket HTTP/1.1\r\nHost: localhost\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n",
	);
	const [head, body] = response.split("\r\n\r\n");
	expect(head.split("\r\n")).toEqual([
		"HTTP/1.1 400 Bad Request",
		"content-type: text/plain",
		"content-length: 15",
		"connection: close",
	]);
	expect(body).toBe("X-Injected: yes");

	expect(
		await send(
			port,
			"GET / HTTP/1.1\r\nHost: a/b\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n",
		),
	).toMatch(/^HTTP\/1\.1 400 /);
});
