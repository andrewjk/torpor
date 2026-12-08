import { addBaseToPath, getBasePath } from "../site/basePath";
import { localeUrl as localePath } from "../site/locale";

/**
 * A link to a page in a particular locale, for language switchers, e.g.
 * `localeUrl("/about", "fr")` for `/fr/about`. Links to pages are otherwise
 * kept in the page's own locale (`href="/about"` is `/fr/about` on a French
 * page), so this is how to link to another one. Following it loads the other
 * locale's document.
 *
 * @param path The page's path, without a locale
 * @param locale One of the site's locales
 */
export default function localeUrl(path: string, locale: string): string {
	return addBaseToPath(localePath(path, locale), getBasePath());
}
