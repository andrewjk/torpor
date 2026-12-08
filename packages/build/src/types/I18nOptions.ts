/**
 * The site's locales, set on `site.i18n`. Every page is served in each
 * locale, with the locale as the first segment of its url (`/fr/about`),
 * apart from the default locale, which has none (`/about`) unless
 * `prefixDefaultLocale` is set.
 */
export default interface I18nOptions {
	/** The locales the site is served in, e.g. `["en", "fr", "de"]`. */
	locales: string[];
	/** The locale of urls with no locale in them, e.g. `"en"`. */
	defaultLocale: string;
	/**
	 * Puts the default locale in its urls too (`/en/about`), redirecting urls
	 * without a locale to it. Defaults to false.
	 */
	prefixDefaultLocale?: boolean;
	/**
	 * Sends a visitor who lands on the site's root to their preferred locale:
	 * the last one they visited (remembered in a cookie), or the first of
	 * their browser's languages (`Accept-Language`) that the site has. With
	 * `prefixDefaultLocale`, every url without a locale is redirected this
	 * way. Defaults to false.
	 */
	detect?: boolean;
}
