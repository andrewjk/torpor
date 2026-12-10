import { type Cron, cronMatches, parseCron } from "./cron";

/** What a schedule's handler is called with. */
export interface ScheduleEvent {
	/** When the schedule runs, as a cron expression, e.g. `"0 3 * * *"` */
	cron: string;
	/** When the run was due */
	scheduledTime: Date;
}

/** A schedule's handler: the default export of its file, or a function. */
export type ScheduleHandler = (event: ScheduleEvent) => void | Promise<void>;

/** A message delivered to a queue's consumer. */
export interface QueueMessage<Body = unknown> {
	id: string;
	body: Body;
	/** How many times delivery has been tried, including this time */
	attempts: number;
	/** When the message was sent */
	timestamp: Date;
}

/**
 * A queue's consumer, called once per message: the default export of its
 * file, or a function. When it throws, the message is retried.
 */
export type QueueHandler<Body = unknown> = (message: QueueMessage<Body>) => void | Promise<void>;

type Loader<T> = () => Promise<{ default: T }>;

/** The site's schedules and queue consumers, as the server runtime gets them. */
export interface Jobs {
	schedules: { cron: string; handler: Loader<ScheduleHandler> }[];
	queues: { name: string; handler: Loader<QueueHandler> }[];
}

// On globalThis, like the drivers, so every copy of this module sees them
const REGISTRY: unique symbol = Symbol.for("torp.Jobs") as any;

function registry(): Jobs {
	const holder = globalThis as unknown as Record<symbol, Jobs>;
	return (holder[REGISTRY] ??= { schedules: [], queues: [] });
}

/**
 * Sets the site's schedules and queue consumers. Called by the server
 * runtime at startup, and by the test helpers; not for use in app code.
 */
export function setJobs(jobs: Jobs): void {
	const holder = globalThis as unknown as Record<symbol, Jobs>;
	holder[REGISTRY] = { schedules: [...jobs.schedules], queues: [...jobs.queues] };
}

/** The distinct cron expressions of the site's schedules. */
export function scheduleCrons(): string[] {
	return [...new Set(registry().schedules.map((job) => job.cron))];
}

/**
 * Runs the schedules with a cron expression, e.g. when the platform triggers
 * it. Every one runs, even when one fails; the failures are thrown together.
 */
export async function runSchedule(cron: string, scheduledTime: Date = new Date()): Promise<void> {
	const jobs = registry().schedules.filter((job) => job.cron === cron);
	if (!jobs.length) {
		throw new Error(`There is no schedule that runs at "${cron}".`);
	}
	const results = await Promise.allSettled(
		jobs.map(async (job) => (await job.handler()).default({ cron, scheduledTime })),
	);
	const errors = results.flatMap((r) => (r.status === "rejected" ? [r.reason] : []));
	if (errors.length === 1) throw errors[0];
	if (errors.length) throw new AggregateError(errors, `${errors.length} schedules failed`);
}

/** Delivers a message to its queue's consumer; throws when the consumer does. */
export async function deliver(queue: string, message: QueueMessage): Promise<void> {
	const consumer = registry().queues.find((q) => q.name === queue);
	if (!consumer) {
		throw new Error(
			`There is no consumer for the "${queue}" queue. Add one in site.config.ts with ` +
				`\`site.addQueue(${JSON.stringify(queue)}, "./src/jobs/${queue}.ts")\`.`,
		);
	}
	await (await consumer.handler()).default(message);
}

/** Whether the site has a consumer for a queue. */
export function hasConsumer(queue: string): boolean {
	return registry().queues.some((q) => q.name === queue);
}

/**
 * Runs the site's schedules on time in this process, checking at the start
 * of each minute (UTC). For runtimes without platform cron triggers, e.g.
 * Node. Returns a function that stops it.
 */
export function startSchedules(): () => void {
	const parsed = new Map<string, Cron>();
	for (const expression of scheduleCrons()) parsed.set(expression, parseCron(expression));
	if (!parsed.size) return () => {};

	let timer: ReturnType<typeof setTimeout> | undefined;
	const tick = () => {
		const now = new Date();
		now.setUTCSeconds(0, 0);
		for (const [expression, cron] of parsed) {
			if (cronMatches(cron, now)) {
				runSchedule(expression, now).catch((error) => {
					console.error(`[torpor] The schedule "${expression}" failed:`, error);
				});
			}
		}
		wait();
	};
	const wait = () => {
		// A little after the minute starts, so the clock has reached it
		timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
	};
	wait();
	return () => clearTimeout(timer);
}
