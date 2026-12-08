import type ServerEvent from "../server/ServerEvent";
import type ModulePreloads from "../types/ModulePreloads";
import type { CspSettings } from "./csp";
import type { LocaleSettings } from "./locale";

/**
 * The base path of the site handling a request.
 *
 * Unlike the client runtime (one site per page), a server process can host
 * several sites with different base paths (tests, multi-tenant servers), so
 * the server must not read the module-global `getBasePath()`. The site's
 * `createServerLoad` handler tags each event with its base here, and response
 * finalization (`ServerEvent.addHeaders`) reads it back.
 *
 * Keyed weakly by the event, so no cleanup is needed when a request ends.
 */
const bases = new WeakMap<ServerEvent, string>();

/** Records the base path of the site handling `ev`. */
export function setRequestBase(ev: ServerEvent, base: string): void {
	bases.set(ev, base);
}

/** The base path of the site handling `ev` ("" when unset). */
export function requestBase(ev: ServerEvent): string {
	return bases.get(ev) ?? "";
}

/** The locale of a request, for sites with locales. */
export type RequestLocale = {
	locale: string;
	i18n: LocaleSettings;
	/** The site's origin, for the hreflang links to the page in each locale */
	origin: string | undefined;
	/** Puts the request's locale into a base-free path (see `localizePath`) */
	localize: (path: string) => string;
};

const locales = new WeakMap<ServerEvent, RequestLocale>();

/** Records the locale of a request, when the site has locales. */
export function setRequestLocale(ev: ServerEvent, value: RequestLocale): void {
	locales.set(ev, value);
}

/** The locale of a request, when the site has locales. */
export function requestLocale(ev: ServerEvent): RequestLocale | undefined {
	return locales.get(ev);
}

/** The Content Security Policy of a page request, with its nonce. */
export type RequestCsp = { settings: CspSettings; nonce: string };

const csps = new WeakMap<ServerEvent, RequestCsp>();

/** Records the policy and nonce of a request, when the site has a policy. */
export function setRequestCsp(ev: ServerEvent, value: RequestCsp): void {
	csps.set(ev, value);
}

/** The policy and nonce of a request, when the site has a policy. */
export function requestCsp(ev: ServerEvent): RequestCsp | undefined {
	return csps.get(ev);
}

const preloads = new WeakMap<ServerEvent, ModulePreloads>();

/**
 * Records the client chunks of the site handling `ev`, which page renders
 * preload (kept per request for the same reason as the base path).
 */
export function setRequestPreloads(ev: ServerEvent, value: ModulePreloads | undefined): void {
	if (value) preloads.set(ev, value);
}

/** The client chunks of the site handling `ev`, if it was built with them. */
export function requestPreloads(ev: ServerEvent): ModulePreloads | undefined {
	return preloads.get(ev);
}
