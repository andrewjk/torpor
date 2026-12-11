import { FORM_ACTION_HEADER } from "../dataRequest.ts";
import $page from "../state/$page";
import client from "../state/client";
import { callFetch } from "./clientMiddleware";
import navigate from "./navigate";
import type { NavigationResult } from "./navigate";
import { navigateDocument, pushEntry } from "./history";
import handleNavigationFailure from "./navigationFailure";
import { invalidateQueries } from "./queryCache";
import {
	keepRefreshedPageData,
	keepRefreshedQueries,
	queriesHeaders,
	readRefreshedBody,
	refreshHeaders,
} from "./refresh";

/**
 * The detail of the `torpor:submit-failed` window event.
 */
export type SubmitFailureDetail = {
	/** The url the form was submitted to. */
	action: string;
	/** The failure that stopped the submit. */
	error?: unknown;
};

export default async function formSubmit(e: SubmitEvent): Promise<void> {
	// We'll take it from here
	e.preventDefault();

	// Reset $page on submit and link navigation
	// TODO: Should we put data in $page.data??
	$page.form = undefined;
	$page.formAction = undefined;
	$page.formValues = undefined;

	// Perform a POST fetch to the form's action location
	const form = e.target as HTMLFormElement;
	const button = e.submitter as HTMLButtonElement | null;
	// HACK: submit buttons have their formAction set to the current page if not
	// set, so we can't just check whether it's empty and fallback to form action
	//const action = button?.formAction ?? form.action;
	let action = form.action || document.URL;
	if (button && button.formAction && button.formAction !== document.URL) {
		action = button.formAction;
	}
	const options = {
		body: button ? new FormData(form, button) : new FormData(form),
		method: "POST",
		mode: "cors",
		credentials: "same-origin",
		// Add a special header which tells the server that we want the raw
		// error response (if applicable) rather than the reloaded page that you
		// would get if submitting a page without javascript. Its value isn't
		// read, but it mustn't be empty: some servers and proxies drop empty
		// headers (e.g. Vite's dev server in front of workerd)
		headers: {
			"X-Torpor-Form-Submit": "1",
			// Ask for the page's refreshed data with the result
			...refreshHeaders(),
			// And the queries' (`data-t-queries`, set by `<Form queries>`)
			...queriesHeaders(formQueries(form)),
		},
	};
	let response: Response;
	try {
		response = await callFetch(
			"form",
			action,
			// @ts-ignore -- don't know what it's complaining about here
			options,
		);
	} catch (error) {
		// A rejected fetch is a failed submission -- offline, or the server
		// couldn't be reached. Nothing navigates and the form keeps what the
		// user typed, so the app can show its own notice and let them retry.
		console.error("The form submit failed", error);
		handleSubmitFailure(form, action, error);
		return;
	}

	// The action may have changed anything, so no page's cached data can be
	// trusted any more
	client.loadCache.clear();

	if (
		response.status === 200 &&
		response.headers.has("Content-Disposition") &&
		/attachment;\s*filename="(.+?)"/.test(response.headers.get("Content-Disposition")!)
	) {
		// TODO: Is this enough to check to see if we have a file that should download?
		// Download the file by creating a dummy <a> and clicking it
		const downloadFileName =
			response.headers.get("Content-Disposition")?.match(/attachment;\s*filename="(.+?)"/)![1] ??
			"file";
		const downloadLink = document.createElement("a");
		downloadLink.href = window.URL.createObjectURL(await response.blob());
		downloadLink.download = downloadFileName;
		downloadLink.click();
	} else if (response.status === 200 && response.headers.has("X-Torpor-Form-Redirect")) {
		// The action redirected (e.g. `seeOther`), and the server passed the
		// location on instead of a 3xx that fetch would follow
		await redirectTo(new URL(response.headers.get("Location") ?? "", action));
	} else if (
		(response.status >= 200 && response.status <= 299) ||
		(response.status >= 400 && response.status <= 499)
	) {
		// Put the response into `$page.form`, and it will be put into `$props`
		// when the page is re-rendered. When the page's data came back with
		// it, the re-render uses that rather than asking again
		$page.formAction = response.headers.get(FORM_ACTION_HEADER) ?? undefined;
		const refreshed = await readRefreshedBody(response);
		// A successful action may have changed what any query read, so all
		// but those whose new results came back with it are reloaded
		if (refreshed) keepRefreshedQueries(refreshed);
		if (response.ok) invalidateQueries(() => true);
		if (refreshed) {
			keepRefreshedPageData(refreshed);
			$page.form = refreshed.form as typeof $page.form;
		} else if (response.headers.get("Content-Type") === "application/json") {
			$page.form = await response.json();
		}
		await navigate(new URL(document.location.href), false, "form");
	} else if (response.status >= 500) {
		// A server error: like a no-javascript submit, the response is the
		// error page rendered at this url with the error status. Swap the
		// document for it -- the url stays, so a transient failure can be
		// retried with a refresh. Without an error page, reload, which will
		// show the raw error response instead
		if (response.headers.get("Content-Type")?.includes("text/html")) {
			const html = await response.text();
			document.open();
			document.write(html);
			document.close();
		} else {
			navigateDocument();
		}
	}
}

/** The query urls a form asks to refresh, from its `data-t-queries` attribute. */
function formQueries(form: HTMLFormElement): string[] {
	// TODO: Stop reading `data-queries` (set by @torpor/ui 1.7) once it's no
	// longer supported
	const value = form.dataset.tQueries ?? form.dataset.queries;
	if (!value) return [];
	try {
		const keys: unknown = JSON.parse(value);
		return Array.isArray(keys) ? keys.filter((key) => typeof key === "string") : [];
	} catch {
		return [];
	}
}

/**
 * Goes to the url a form action redirected to, rendering it in place like a
 * link click when it's a page on this site, or with a document load otherwise
 * (e.g. an off-site checkout or sign-in page).
 */
export async function redirectTo(url: URL): Promise<void> {
	if (url.origin !== document.location.origin) {
		navigateDocument(url.href);
		return;
	}

	let result: NavigationResult;
	try {
		result = await navigate(url, false, "form");
	} catch (error) {
		// `navigate` catches its own failures, but never let an unexpected
		// throw swallow the fallback
		console.error(error);
		result = { type: "failed", error };
	}
	if (result.type === "rendered") {
		pushEntry(url);
	} else if (result.type === "superseded" || result.type === "cancelled") {
		// A newer navigation won; it owns the history entry and the page
		return;
	} else if (handleNavigationFailure(url.href, result) === "document") {
		navigateDocument(url.href);
	}
}

/**
 * Tells the app that a client form submission failed (offline, or the server
 * couldn't be reached), so it can show its own notice. The form keeps the
 * values the user typed, ready for the app to retry.
 *
 * Dispatched on `window` as a cancelable `torpor:submit-failed` `CustomEvent`.
 * An app that cancels it asks for a native form submission after all, e.g. a
 * service worker serves the POST, or the browser's own offline handling is
 * preferred.
 */
function handleSubmitFailure(form: HTMLFormElement, action: string, error: unknown): void {
	const event = new CustomEvent<SubmitFailureDetail>("torpor:submit-failed", {
		cancelable: true,
		detail: { action, error },
	});
	// `dispatchEvent` returns false when a handler cancelled it
	if (!window.dispatchEvent(event)) {
		// The prototype call, because a field named "submit" shadows `form.submit`
		HTMLFormElement.prototype.submit.call(form);
		return;
	}

	console.warn(
		`The form submission to ${action} failed; staying on the current page. ` +
			"Listen for torpor:submit-failed to show your own notice.",
	);
}
