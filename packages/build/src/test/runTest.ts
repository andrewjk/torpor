import path from "node:path";
import ServerEvent from "../server/ServerEvent.ts";
import Router from "../site/Router.ts";
import Site from "../site/Site";
import { setJobs } from "../services/jobs";
import { fakeMail, fakeQueue, memoryKv, memoryStorage } from "../services/memory";
import sqlite from "../services/sqlite";
import { setDefaultDrivers, setDrivers } from "../services/registry";
import type { Drivers } from "../services/types";
import { createServerLoad } from "../site/serverHandlers.ts";
import { setEnvSchema } from "../env";
import { normalizeBasePath, normalizeOrigin } from "../site/basePath";
import { normalizeCsp } from "../site/csp";
import { normalizeI18n } from "../site/locale";
import siteJobs from "./siteJobs";

let testDrivers: Drivers | undefined;

/**
 * Uses the site's drivers, with in-memory ones (mail that's never sent, a
 * queue that keeps messages until it's drained, and an SQLite database) for
 * the services it doesn't set, kept for the whole test run
 */
export function useTestDrivers(site: Site): void {
	setDrivers(site);
	setDefaultDrivers(
		(testDrivers ??= {
			storage: memoryStorage(),
			kv: memoryKv(),
			mail: fakeMail(),
			queue: fakeQueue(),
			db: sqlite({ file: ":memory:" }),
		}),
	);
}

/** A request for `runTest` and `testClient`: its method, headers, cookies and body. */
export interface TestRequest {
	/** The method (default GET, or POST when there's a body) */
	method?: string;
	headers?: HeadersInit;
	/** Cookies to send, by name */
	cookies?: Record<string, string>;
	/** A body sent as JSON */
	json?: unknown;
	/** A body sent as a form, e.g. to a page's action */
	form?: FormData | Record<string, string | Blob | (string | Blob)[]>;
	/** Any other body */
	body?: BodyInit;
	/**
	 * Values for `env()` in this request, over `process.env`. A session
	 * secret (`TORPOR_SESSION_SECRET`) is set for tests that don't give one
	 */
	env?: Record<string, unknown>;
}

/** Makes the `Request` for a test request, at `http://localhost`. */
export function testRequest(route: string, init: TestRequest = {}): Request {
	if (!route.startsWith("/")) route = "/" + route;
	const headers = new Headers(init.headers);
	let body: BodyInit | undefined = init.body;
	if (init.json !== undefined) {
		body = JSON.stringify(init.json);
		if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
	} else if (init.form !== undefined) {
		body = toFormData(init.form);
	}
	if (init.cookies && Object.keys(init.cookies).length) {
		const sent = Object.entries(init.cookies).map(([name, value]) => `${name}=${value}`);
		const existing = headers.get("Cookie");
		headers.set("Cookie", [existing, ...sent].filter(Boolean).join("; "));
	}
	const method = init.method?.toUpperCase() ?? (body === undefined ? "GET" : "POST");
	return new Request(`http://localhost${route}`, { method, headers, body });
}

function toFormData(form: NonNullable<TestRequest["form"]>): FormData {
	if (form instanceof FormData) return form;
	const data = new FormData();
	for (const [name, value] of Object.entries(form)) {
		for (const item of Array.isArray(value) ? value : [value]) data.append(name, item);
	}
	return data;
}

/** The environment for a test request: `process.env`, a session secret, and the test's values. */
function testEnv(values: Record<string, unknown> | undefined): Record<string, unknown> {
	return {
		TORPOR_SESSION_SECRET: "torpor-test-session-secret",
		...process.env,
		...values,
	};
}

/**
 * Runs a site route in test mode, through the same handlers and middleware as
 * the site's server, with in-memory drivers for the services it doesn't set
 * (see `useTestDrivers`)
 *
 * ```ts
 * const page = await runTest(site, "/account", { cookies: { session } });
 * const created = await runTest(site, "/api/posts", { json: { title: "Hi" } });
 * ```
 *
 * @param site The site configuration, with routing configured
 * @param route The route path e.g. `/home`
 * @param request The request's method, headers, cookies, body and env, or
 * the ServerEvent to run
 * @returns An HTTP response containing the requested data, HTML, or error status
 */
export default async function runTest(
	site: Site,
	route: string,
	request?: TestRequest | ServerEvent,
): Promise<Response> {
	const ev =
		request instanceof ServerEvent ? request : new ServerEvent(testRequest(route, request));

	useTestDrivers(site);
	setJobs(siteJobs(site));
	setEnvSchema(site.env);
	// @ts-ignore
	globalThis.adapter = {
		// @ts-ignore
		...globalThis.adapter,
		env: testEnv(request instanceof ServerEvent ? undefined : request?.env),
	};

	// Build the router from the Site object created by the user
	const router = new Router();
	router.addPages(
		site.routes.map((r) => ({
			path: r.path,
			type: r.type,
			endPoint: async () => {
				if (r.file) {
					const mod = await import(/* @vite-ignore */ path.join(site.root, r.file));
					// A .torp file's default export is a component, so wrap it as
					// a PageEndPoint ({ component }) for the entries
					if (r.file.endsWith(".torp")) {
						return { default: { component: mod.default } };
					}
					return mod;
				}
				// Inline endpoint (no file) — return directly from memory
				return { default: r.endPoint };
			},
			subFolder: r.subFolder,
		})),
	);

	// Run the request through the same handlers the site server uses, with
	// the site's middleware and settings, so the test harness can never drift
	// from production behavior
	const load = createServerLoad(
		router,
		normalizeBasePath(site.basePath),
		site.middleware,
		false,
		undefined,
		{
			i18n: normalizeI18n(site.i18n),
			origin: site.origin ? normalizeOrigin(site.origin) : undefined,
			csp: normalizeCsp(site.csp),
		},
	);
	// Then add the cookies and headers the request set, as the site's server does
	ev.response = (await load(ev, "%COMPONENT_BODY%")) ?? new Response(null, { status: 200 });
	ev.addHeaders();
	return ev.response;
}
