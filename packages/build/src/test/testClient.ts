import type Site from "../site/Site";
import runTest, { type TestRequest } from "./runTest";

/** A request's options for a `testClient` call, without the method. */
export type TestClientRequest = Omit<TestRequest, "method">;

/** The cookies a `testClient` keeps between requests, as a browser would. */
export interface TestCookies {
	/** A cookie's value, as the server set it */
	get(name: string): string | undefined;
	set(name: string, value: string): void;
	delete(name: string): void;
	clear(): void;
	/** Every cookie, by name */
	all(): Record<string, string>;
}

export interface TestClient {
	get(route: string, request?: TestClientRequest): Promise<Response>;
	post(route: string, request?: TestClientRequest): Promise<Response>;
	put(route: string, request?: TestClientRequest): Promise<Response>;
	patch(route: string, request?: TestClientRequest): Promise<Response>;
	del(route: string, request?: TestClientRequest): Promise<Response>;
	/** A request with any method */
	request(route: string, request?: TestRequest): Promise<Response>;
	readonly cookies: TestCookies;
}

export interface TestClientOptions {
	/** Values for `env()` in every request (a request's own `env` goes over them) */
	env?: Record<string, unknown>;
	/** Cookies to start with */
	cookies?: Record<string, string>;
}

/**
 * Makes a client that runs requests through a site, like `runTest`, and
 * keeps the cookies its responses set for the requests after them, as a
 * browser does. So a test can sign in, then load a page that needs it:
 *
 * ```ts
 * const client = testClient(site);
 * await client.post("/login", { form: { email, password } });
 * const account = await client.get("/account");
 * expect(client.cookies.get("session")).toBeDefined();
 * ```
 *
 * Redirects aren't followed: a response's status and `Location` are the
 * test's to check.
 */
export default function testClient(site: Site, options: TestClientOptions = {}): TestClient {
	const jar = new Map<string, string>(Object.entries(options.cookies ?? {}));

	async function request(route: string, init: TestRequest = {}): Promise<Response> {
		const response = await runTest(site, route, {
			...init,
			cookies: { ...Object.fromEntries(jar), ...init.cookies },
			env: { ...options.env, ...init.env },
		});
		keepCookies(jar, response);
		return response;
	}

	const method =
		(name: string) =>
		(route: string, init: TestClientRequest = {}): Promise<Response> =>
			request(route, { ...init, method: name });

	return {
		get: method("GET"),
		post: method("POST"),
		put: method("PUT"),
		patch: method("PATCH"),
		del: method("DELETE"),
		request,
		cookies: {
			get: (name) => jar.get(name),
			set: (name, value) => void jar.set(name, value),
			delete: (name) => void jar.delete(name),
			clear: () => jar.clear(),
			all: () => Object.fromEntries(jar),
		},
	};
}

/** Keeps the cookies a response sets, and drops the ones it expires. */
function keepCookies(jar: Map<string, string>, response: Response): void {
	for (const header of response.headers.getSetCookie()) {
		const [pair, ...attributes] = header.split(";");
		const split = pair.indexOf("=");
		if (split < 1) continue;
		const name = pair.slice(0, split).trim();
		const value = pair.slice(split + 1).trim();
		if (expires(attributes) || value === "") {
			jar.delete(name);
		} else {
			jar.set(name, value);
		}
	}
}

/** Whether a cookie's attributes say it has expired, e.g. `Max-Age=0` when it's cleared. */
function expires(attributes: string[]): boolean {
	for (const attribute of attributes) {
		const [key, value = ""] = attribute.split("=").map((part) => part.trim());
		if (/^max-age$/i.test(key) && Number(value) <= 0) return true;
		if (/^expires$/i.test(key) && Date.parse(value) <= Date.now()) return true;
	}
	return false;
}
