import env from "@torpor/build/env";

/**
 * Gets a binding from the request's Cloudflare environment. Bindings only
 * exist on the environment a request is handled with, so drivers look them
 * up on each call rather than when they're created.
 */
export default function binding<T>(name: string, service: string, setting: string): T {
	const value = (env() as unknown as Record<string, unknown>)[name];
	if (!value) {
		throw new Error(
			`There is no "${name}" binding for the ${service} driver. Add one to wrangler.toml ` +
				`(e.g. \`${setting}\`), or pass the name of yours to the driver.`,
		);
	}
	return value as T;
}
