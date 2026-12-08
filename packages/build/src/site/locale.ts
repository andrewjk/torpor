import type I18nOptions from "../types/I18nOptions";

/**
 * A site's locale settings, normalized from `site.i18n`. Kept on the client
 * (from the manifest) and by the server handler, like the base path.
 *
 * Markup and server code are written without the locale, the same as without
 * the base: the server and client strip the locale from a url before routing
 * (into `$page.locale`), and add the page's locale back to the links (`href`
 * and `action`) of pages and redirects. A link that already has a locale in
 * it is left alone, so `localeUrl` can link to another locale.
 */
export type LocaleSettings = Required<I18nOptions>;

/** The name of the cookie that remembers the visitor's locale, when detecting. */
export const LOCALE_COOKIE = "torpor-locale";

/**
 * Validates and normalizes `site.i18n`, throwing a descriptive error when it
 * can't be used.
 */
export function normalizeI18n(options: I18nOptions | undefined): LocaleSettings | undefined {
	if (!options) return undefined;
	const { locales, defaultLocale } = options;
	if (!Array.isArray(locales) || locales.length === 0) {
		throw new Error(`site.i18n.locales must list at least one locale (e.g. ["en", "fr"])`);
	}
	for (const locale of locales) {
		if (typeof locale !== "string" || !/^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/.test(locale)) {
			throw new Error(
				`site.i18n.locales must be locale codes like "en" or "pt-BR", got "${String(locale)}"`,
			);
		}
	}
	if (new Set(locales.map((l) => l.toLowerCase())).size !== locales.length) {
		throw new Error(`site.i18n.locales has a locale more than once: ${locales.join(", ")}`);
	}
	if (!locales.includes(defaultLocale)) {
		throw new Error(
			`site.i18n.defaultLocale ("${defaultLocale}") must be one of site.i18n.locales (${locales.join(", ")})`,
		);
	}
	return {
		locales: [...locales],
		defaultLocale,
		prefixDefaultLocale: options.prefixDefaultLocale ?? false,
		detect: options.detect ?? false,
	};
}

/** The url prefix of a locale: `/fr`, or nothing for an unprefixed default. */
export function localePrefix(locale: string, i18n: LocaleSettings): string {
	return locale === i18n.defaultLocale && !i18n.prefixDefaultLocale ? "" : "/" + locale;
}

/**
 * Splits the locale off the front of a (base-free) pathname. `locale` is the
 * locale in the path, or undefined when it has none; `pathname` is the rest.
 */
export function splitLocale(
	pathname: string,
	i18n: LocaleSettings,
): { locale: string | undefined; pathname: string } {
	const end = pathname.indexOf("/", 1);
	const first = end === -1 ? pathname.slice(1) : pathname.slice(1, end);
	const locale = i18n.locales.find((l) => l === first);
	if (locale === undefined) return { locale: undefined, pathname };
	return { locale, pathname: end === -1 ? "/" : pathname.slice(end) };
}

/**
 * Puts a locale into a base-free absolute path (`/about` becomes `/fr/about`
 * for "fr"). A path that already has a locale is kept, so a link to another
 * locale stays one. It's made canonical (`/en/about` becomes `/about` when
 * the default locale isn't prefixed), except when detecting the locale: then
 * the prefix marks the visitor's choice, and the server remembers it before
 * redirecting to the canonical url. Relative paths, `//...` and full urls are
 * left alone, as are paths that `isPage` says aren't pages (files, api
 * endpoints).
 */
export function localizePath(
	path: string,
	locale: string,
	i18n: LocaleSettings,
	isPage: (pathname: string) => boolean = () => true,
): string {
	if (!path.startsWith("/") || path.startsWith("//")) return path;
	const suffixStart = path.search(/[?#]/);
	const pathname = suffixStart === -1 ? path : path.slice(0, suffixStart);
	const suffix = suffixStart === -1 ? "" : path.slice(suffixStart);
	const split = splitLocale(pathname, i18n);
	if (!isPage(split.pathname)) return path;
	if (split.locale !== undefined && i18n.detect) return path;
	const target = split.locale ?? locale;
	const prefix = localePrefix(target, i18n);
	const rest = split.pathname === "/" && prefix ? "" : split.pathname;
	return prefix + rest + suffix || "/";
}

/**
 * A link to a page in a particular locale, e.g. `localeUrl("/about", "fr")`
 * for `/fr/about`, for language switchers. The locale stays in the link
 * (it's made canonical where the page renders it), so pages and redirects
 * don't swap it for their own.
 */
export function localeUrl(path: string, locale: string): string {
	if (!path.startsWith("/")) path = "/" + path;
	return "/" + locale + (path === "/" ? "" : path);
}

/** The text direction of a locale, for `<html dir>`. */
export function textDirection(locale: string): "ltr" | "rtl" {
	try {
		const intlLocale = new Intl.Locale(locale) as Intl.Locale & {
			getTextInfo?: () => { direction?: string };
			textInfo?: { direction?: string };
		};
		const info = intlLocale.getTextInfo?.() ?? intlLocale.textInfo;
		if (info?.direction === "rtl") return "rtl";
		if (info?.direction === "ltr") return "ltr";
	} catch {
		// Not a locale Intl knows; fall back to the list below
	}
	const language = locale.split("-")[0]!.toLowerCase();
	return RTL_LANGUAGES.has(language) ? "rtl" : "ltr";
}

const RTL_LANGUAGES = new Set([
	"ar",
	"arc",
	"dv",
	"fa",
	"ha",
	"he",
	"khw",
	"ks",
	"ku",
	"ps",
	"sd",
	"ur",
	"yi",
]);

/**
 * The visitor's preferred locale: the one remembered in their cookie, or the
 * first of their `Accept-Language` languages (by quality) that the site has,
 * matching a language without its region (`fr-CA` for `fr`) when there's no
 * exact match. Falls back to the default locale.
 */
export function preferredLocale(
	acceptLanguage: string | null,
	cookie: string | undefined,
	i18n: LocaleSettings,
): string {
	if (cookie !== undefined && i18n.locales.includes(cookie)) return cookie;
	if (!acceptLanguage) return i18n.defaultLocale;
	const wanted = acceptLanguage
		.split(",")
		.map((part, index) => {
			const [tag, ...params] = part.trim().split(";");
			const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
			return { tag: tag!.trim().toLowerCase(), q: q ? Number(q.slice(2)) : 1, index };
		})
		.filter((entry) => entry.tag && entry.tag !== "*" && entry.q > 0)
		.sort((a, b) => b.q - a.q || a.index - b.index);
	const lower = i18n.locales.map((l) => l.toLowerCase());
	for (const { tag } of wanted) {
		const exact = lower.indexOf(tag);
		if (exact !== -1) return i18n.locales[exact]!;
		const language = tag.split("-")[0];
		const partial = lower.findIndex((l) => l === language || l.split("-")[0] === language);
		if (partial !== -1) return i18n.locales[partial]!;
	}
	return i18n.defaultLocale;
}
