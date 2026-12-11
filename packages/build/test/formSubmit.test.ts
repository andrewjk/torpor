// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import formSubmit from "../src/nav/formSubmit";
import navigate from "../src/nav/navigate";

vi.mock("../src/nav/navigate", () => ({ default: vi.fn() }));
const navigateMock = vi.mocked(navigate);

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

beforeEach(() => {
	// `reload()` navigates too
	navigateMock.mockResolvedValue({ type: "rendered" });
});

afterEach(() => {
	fetchMock.mockReset();
	navigateMock.mockReset();
});

/** The response the server sends a client submit when its action redirected. */
function redirectResponse(location: string): Response {
	return new Response(null, {
		status: 200,
		headers: { "X-Torpor-Form-Redirect": "1", Location: location },
	});
}

/**
 * Submits a form like the runtime does: a form without a submitter, posted
 * to its action url.
 */
function submit(queries?: string[], attribute = "data-t-queries"): Promise<void> {
	const form = document.createElement("form");
	form.setAttribute("action", "http://localhost/posts");
	if (queries) form.setAttribute(attribute, JSON.stringify(queries));
	const event = {
		preventDefault: () => {},
		target: form,
		submitter: undefined,
	} as unknown as SubmitEvent;
	return formSubmit(event);
}

test("the submitter's name/value is included in the request body", async () => {
	// A FormData built from the form alone excludes submit buttons; the
	// clicked submitter must be passed to the constructor explicitly
	const form = document.createElement("form");
	form.setAttribute("action", "http://localhost/posts");
	form.innerHTML =
		'<button name="response" value="yes">Yes</button><button name="response" value="no">No</button>';
	document.body.append(form);
	const event = {
		preventDefault: () => {},
		target: form,
		submitter: form.querySelectorAll("button")[1],
	} as unknown as SubmitEvent;

	fetchMock.mockResolvedValue(new Response(null, { status: 200 }));

	await formSubmit(event);

	const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
	expect(options.body).toBeInstanceOf(FormData);
	expect((options.body as FormData).get("response")).toBe("no");
});

test("a 5xx response replaces the document with the error page", async () => {
	// The server renders the error page at the form's url with the error
	// status; the document is swapped for it without a navigation, so the
	// address bar keeps the url (a transient failure can be retried with a
	// refresh)
	fetchMock.mockResolvedValue(
		new Response("<html><head><title>error</title></head><body><p>error page</p></body></html>", {
			status: 500,
			headers: { "Content-Type": "text/html" },
		}),
	);

	await submit();

	expect(fetchMock).toHaveBeenCalledWith(
		"http://localhost/posts",
		expect.objectContaining({ method: "POST" }),
	);
	expect(document.title).toBe("error");
	expect(document.body.innerHTML).toContain("error page");
});

test("a rejected submit fires torpor:submit-failed and keeps the page", async () => {
	fetchMock.mockRejectedValue(new TypeError("network down"));
	const listener = vi.fn();
	const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
	const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
	window.addEventListener("torpor:submit-failed", listener);
	try {
		await submit();

		expect(listener).toHaveBeenCalledTimes(1);
		const event = listener.mock.calls[0][0] as CustomEvent;
		expect(event.cancelable).toBe(true);
		expect(event.detail.action).toBe("http://localhost/posts");
		expect(event.detail.error).toBeInstanceOf(TypeError);
		// The submission was swallowed (the app didn't cancel), so warn
		expect(consoleWarn).toHaveBeenCalled();
	} finally {
		window.removeEventListener("torpor:submit-failed", listener);
		consoleWarn.mockRestore();
		consoleError.mockRestore();
	}
});

test("cancelling torpor:submit-failed does a native submit", async () => {
	fetchMock.mockRejectedValue(new TypeError("network down"));
	const nativeSubmit = vi.spyOn(HTMLFormElement.prototype, "submit").mockImplementation(() => {});
	const cancel = (event: Event) => event.preventDefault();
	const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
	window.addEventListener("torpor:submit-failed", cancel);
	try {
		await submit();

		// The app asked the document to take over, like a submission from a
		// page without JavaScript
		expect(nativeSubmit).toHaveBeenCalledTimes(1);
	} finally {
		window.removeEventListener("torpor:submit-failed", cancel);
		nativeSubmit.mockRestore();
		consoleError.mockRestore();
	}
});

test("the submit header isn't empty", async () => {
	// Some servers and proxies drop empty headers, and then the server treats
	// the submit as a no-javascript one
	fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

	await submit().catch(() => {});

	const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
	expect((options.headers as Record<string, string>)["X-Torpor-Form-Submit"]).toBe("1");
});

test("a redirect to a page on the site renders it in place, once", async () => {
	const url = new URL("/posts/1", document.location.href).href;
	fetchMock.mockResolvedValue(redirectResponse(url));
	const before = window.history.length;

	await submit();

	// Rendered by the client navigation alone (no document load of the same
	// url after it), with a history entry for the new page
	expect(navigateMock).toHaveBeenCalledTimes(1);
	expect(navigateMock.mock.calls[0][0].href).toBe(url);
	expect(window.history.length).toBe(before + 1);
	expect(document.location.href).toBe(url);
});

test("a redirect off the site leaves it with a document load", async () => {
	fetchMock.mockResolvedValue(redirectResponse("https://checkout.example.com/pay"));
	// jsdom doesn't implement document navigation, and reports the attempt
	const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
	try {
		await submit();

		expect(navigateMock).not.toHaveBeenCalled();
	} finally {
		consoleError.mockRestore();
	}
});

test("a redirect that a newer navigation supersedes does nothing", async () => {
	fetchMock.mockResolvedValue(redirectResponse(new URL("/posts/2", document.location.href).href));
	navigateMock.mockResolvedValue({ type: "superseded" });
	const before = window.history.length;
	const href = document.location.href;

	await submit();

	expect(window.history.length).toBe(before);
	expect(document.location.href).toBe(href);
});

test("a submit clears every page's cached data", async () => {
	const { default: client } = await import("../src/state/client");
	client.loadCache.set("/posts", { time: Date.now(), staleTime: 60_000, layouts: [], page: {} });
	fetchMock.mockResolvedValue(new Response(null, { status: 200 }));

	await submit();

	expect(client.loadCache.size).toBe(0);
});

test("a submit asks for the page's data, and the re-render uses what comes back", async () => {
	const { default: client } = await import("../src/state/client");
	const { default: $page } = await import("../src/state/$page");
	const { REFRESH_HEADER, REFRESHED_HEADER } = await import("../src/dataRequest");
	window.history.replaceState(null, "", "/posts");
	fetchMock.mockResolvedValue(
		new Response(JSON.stringify({ form: { saved: true }, data: { loads: [{ count: 2 }] } }), {
			status: 200,
			headers: { "Content-Type": "application/json", [REFRESHED_HEADER]: "1" },
		}),
	);
	let primed: unknown;
	navigateMock.mockImplementation(async () => {
		primed = client.prefetchedServerData["/posts"];
		return { type: "rendered" };
	});

	await submit();

	const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
	expect((options.headers as Record<string, string>)[REFRESH_HEADER]).toBe("/posts");
	expect($page.form).toEqual({ saved: true });
	expect(primed).toEqual({ loads: [{ count: 2 }] });
	expect(fetchMock).toHaveBeenCalledTimes(1);
	window.history.replaceState(null, "", "/");
});

test("a submit's result is tagged with the action that produced it", async () => {
	const { default: $page } = await import("../src/state/$page");
	const issues = [{ message: "Required", path: ["title"] }];
	fetchMock.mockResolvedValue(
		new Response(JSON.stringify({ message: "Invalid", issues }), {
			status: 422,
			headers: { "Content-Type": "application/json", "X-Torpor-Form-Action": "save" },
		}),
	);

	await submit();

	expect($page.form).toEqual({ message: "Invalid", issues });
	expect($page.formAction).toBe("save");
});

test("a submit asks for its form's queries, and keeps what comes back", async () => {
	const { $run } = await import("@torpor/view");
	const { QUERIES_HEADER, REFRESHED_HEADER } = await import("../src/dataRequest");
	const { cachedQuery, invalidateQueries } = await import("../src/nav/queryCache");
	const runs = { kept: 0, other: 0 };
	const seen: unknown[] = [];
	$run(() => {
		runs.kept++;
		void cachedQuery("/api/kept", 0, async () => ["old"]).then((value) => seen.push(value));
	});
	$run(() => {
		runs.other++;
		void cachedQuery("/api/other", 0, async () => ["other"]);
	});
	await new Promise((resolve) => setTimeout(resolve, 0));
	fetchMock.mockResolvedValue(
		new Response(JSON.stringify({ status: 200, queries: { "/api/kept": ["new"] } }), {
			status: 200,
			headers: { "Content-Type": "application/json", [REFRESHED_HEADER]: "1" },
		}),
	);
	navigateMock.mockResolvedValue({ type: "rendered" });

	await submit(["/api/kept"]);
	await new Promise((resolve) => setTimeout(resolve, 0));

	const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
	expect((options.headers as Record<string, string>)[QUERIES_HEADER]).toBe(
		JSON.stringify(["/api/kept"]),
	);
	// The kept query re-ran once, with what came back; every other query was
	// invalidated
	expect(runs).toEqual({ kept: 2, other: 2 });
	expect(seen.at(-1)).toEqual(["new"]);
	invalidateQueries(() => true);
});

test("a form from an older @torpor/ui asks for its queries too", async () => {
	const { QUERIES_HEADER } = await import("../src/dataRequest");
	fetchMock.mockResolvedValue(
		new Response(JSON.stringify({ status: 200 }), {
			status: 200,
			headers: { "Content-Type": "application/json" },
		}),
	);
	navigateMock.mockResolvedValue({ type: "rendered" });

	await submit(["/api/old"], "data-queries");

	const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
	expect((options.headers as Record<string, string>)[QUERIES_HEADER]).toBe(
		JSON.stringify(["/api/old"]),
	);
});

test("a form without queries doesn't ask for any", async () => {
	const { QUERIES_HEADER } = await import("../src/dataRequest");
	fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
	await submit();
	const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
	expect((options.headers as Record<string, string>)[QUERIES_HEADER]).toBeUndefined();
});
