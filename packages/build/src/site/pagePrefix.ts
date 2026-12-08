import client from "../state/client";
import { getBasePath, stripBaseFromUrl } from "./basePath";
import { localePrefix, splitLocale } from "./locale";

/**
 * The prefix of the urls of the page on screen: the site's base path, then
 * its locale (`/app/fr`), for the client's data requests and load urls.
 */
export function pagePrefix(): string {
	const base = getBasePath();
	const { i18n, locale } = client;
	return i18n && locale !== undefined ? base + localePrefix(locale, i18n) : base;
}

/**
 * Takes the base path and the locale off a url, for routing on the client
 * (like the server does). Returns undefined for a url that isn't under the
 * base path. `locale` is the locale in the url, if any.
 */
export function stripPagePrefix(url: URL): { url: URL; locale: string | undefined } | undefined {
	const stripped = stripBaseFromUrl(url, getBasePath());
	if (!stripped) return undefined;
	if (!client.i18n) return { url: stripped, locale: undefined };
	const split = splitLocale(stripped.pathname, client.i18n);
	stripped.pathname = split.pathname;
	return { url: stripped, locale: split.locale };
}
