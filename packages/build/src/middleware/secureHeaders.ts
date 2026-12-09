import type MiddlewareFunction from "../server/types/MiddlewareFunction";
import withHeaders from "./withHeaders";

/** A header's value, or false to leave it out. */
type HeaderSetting = string | false;

export interface SecureHeadersOptions {
	/** Default `max-age=31536000; includeSubDomains`, on https requests only */
	strictTransportSecurity?: HeaderSetting;
	/** Default `nosniff` */
	xContentTypeOptions?: HeaderSetting;
	/** Default `strict-origin-when-cross-origin` */
	referrerPolicy?: HeaderSetting;
	/** Default `SAMEORIGIN` (`site.csp`'s `frame-ancestors` is the modern way) */
	xFrameOptions?: HeaderSetting;
	/** Default `same-origin` */
	crossOriginOpenerPolicy?: HeaderSetting;
	/** Default `same-origin` */
	crossOriginResourcePolicy?: HeaderSetting;
	/** Default `?1` */
	originAgentCluster?: HeaderSetting;
	/** Default `0`, turning off old browsers' XSS auditor, which did harm */
	xXssProtection?: HeaderSetting;
	/** Not set by default, e.g. `camera=(), microphone=(), geolocation=()` */
	permissionsPolicy?: HeaderSetting;
}

const DEFAULTS: Record<keyof SecureHeadersOptions, [header: string, value: HeaderSetting]> = {
	strictTransportSecurity: ["Strict-Transport-Security", "max-age=31536000; includeSubDomains"],
	xContentTypeOptions: ["X-Content-Type-Options", "nosniff"],
	referrerPolicy: ["Referrer-Policy", "strict-origin-when-cross-origin"],
	xFrameOptions: ["X-Frame-Options", "SAMEORIGIN"],
	crossOriginOpenerPolicy: ["Cross-Origin-Opener-Policy", "same-origin"],
	crossOriginResourcePolicy: ["Cross-Origin-Resource-Policy", "same-origin"],
	originAgentCluster: ["Origin-Agent-Cluster", "?1"],
	xXssProtection: ["X-XSS-Protection", "0"],
	permissionsPolicy: ["Permissions-Policy", false],
};

/**
 * Adds security headers to every response, with safe defaults that each
 * option can change or turn off (`false`). A header the response already
 * has is left as it is. The Content Security Policy is `site.csp`'s job.
 *
 * ```ts
 * site.middleware.push(secureHeaders({ permissionsPolicy: "camera=()" }));
 * ```
 */
export default function secureHeaders(options: SecureHeadersOptions = {}): MiddlewareFunction {
	const settings = Object.entries(DEFAULTS).flatMap(([key, [header, value]]) => {
		const setting = options[key as keyof SecureHeadersOptions] ?? value;
		return setting === false ? [] : [[header, setting] as const];
	});
	return {
		exit(ev) {
			const response = ev.response;
			if (!response) return;
			const https = new URL(ev.request.url).protocol === "https:";
			return withHeaders(response, (headers) => {
				for (const [header, value] of settings) {
					if (header === "Strict-Transport-Security" && !https) continue;
					if (!headers.has(header)) headers.set(header, value);
				}
			});
		},
	};
}
