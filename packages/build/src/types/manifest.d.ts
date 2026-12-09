import type MiddlewareFunction from "../server/types/MiddlewareFunction";
import type { CspSettings } from "../site/csp";
import type { LocaleSettings } from "../site/locale";
import type ManifestRoute from "./ManifestRoute";
import type ModulePreloads from "./ModulePreloads";
import type { Jobs } from "../services/jobs";

declare const manifest: {
	base: string;
	viewTransitions?: boolean;
	/** Whether page data is read from prerendered `~server.json` files */
	staticData?: boolean;
	/** The site's locales (`site.i18n`), normalized */
	i18n?: LocaleSettings;
	/** The site's Content Security Policy (`site.csp`), for server builds */
	csp?: CspSettings;
	/** The site's origin (`site.origin`), for server builds */
	origin?: string;
	middleware?: MiddlewareFunction[];
	routes: ManifestRoute[];
	/** The client chunks each page needs (production server builds only). */
	preloads?: ModulePreloads;
	/** The cron jobs and queue consumers (server builds only). */
	jobs?: Jobs;
	/** True when running under the dev server (`tb --dev`). */
	dev?: boolean;
};

export default manifest;
