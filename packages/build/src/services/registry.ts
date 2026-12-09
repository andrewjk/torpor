import type { Drivers } from "./types";

type Service = keyof Drivers;

// Rides on globalThis so that every copy of this module (e.g. the one in a
// site's server bundle and the one its tests import) sees the same drivers
const REGISTRY: unique symbol = Symbol.for("torp.Drivers") as any;

type Registry = { site: Drivers; defaults: Drivers };

function registry(): Registry {
	const holder = globalThis as unknown as Record<symbol, Registry>;
	return (holder[REGISTRY] ??= { site: {}, defaults: {} });
}

/**
 * Sets the drivers a site chose (`site.storage` etc). Called by the server
 * runtime at startup, and by `runTest`; not for use in app code.
 */
export function setDrivers(drivers: Drivers): void {
	const site = registry().site;
	for (const name of SERVICES) {
		site[name] = drivers[name] as any;
	}
}

/**
 * Sets the deploy adapter's default drivers, used for the services the site
 * doesn't set itself. Called by the server runtime at startup.
 */
export function setDefaultDrivers(drivers: Drivers): void {
	registry().defaults = { ...drivers };
}

const SERVICES: Service[] = ["storage", "kv", "mail", "db", "queue"];

const SETTINGS: Record<Service, string> = {
	storage: "site.storage = s3({ ... })",
	kv: "site.kv = memoryKv()",
	mail: "site.mail = resend({ ... })",
	db: 'site.db = sqlite({ file: "./data.db" })',
	queue: "site.queue = memoryQueue()",
};

/** The driver for a service: the site's, or else the deploy adapter's. */
export function driverFor<Name extends Service>(name: Name): NonNullable<Drivers[Name]> {
	const { site, defaults } = registry();
	const driver = site[name] ?? defaults[name];
	if (!driver) {
		throw new Error(
			`There is no ${name} driver. Set one in site.config.ts (e.g. \`${SETTINGS[name]}\`), ` +
				`or use a deploy adapter that has a default. Services can only be used in server ` +
				`code (load functions, actions, +server endpoints, hooks).`,
		);
	}
	return driver as NonNullable<Drivers[Name]>;
}
