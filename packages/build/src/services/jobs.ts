import { type Cron, cronMatches, parseCron } from "./cron";

/** What a cron job's handler is called with. */
export interface CronEvent {
	/** The job's schedule, e.g. `"0 3 * * *"` */
	cron: string;
	/** When the run was due */
	scheduledTime: Date;
}

/** A cron job's handler: the default export of its file, or a function. */
export type CronHandler = (event: CronEvent) => void | Promise<void>;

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

/** The site's cron jobs and queue consumers, as the server runtime gets them. */
export interface Jobs {
	crons: { schedule: string; handler: Loader<CronHandler> }[];
	queues: { name: string; handler: Loader<QueueHandler> }[];
}

// On globalThis, like the drivers, so every copy of this module sees them
const REGISTRY: unique symbol = Symbol.for("torp.Jobs") as any;

function registry(): Jobs {
	const holder = globalThis as unknown as Record<symbol, Jobs>;
	return (holder[REGISTRY] ??= { crons: [], queues: [] });
}

/**
 * Sets the site's cron jobs and queue consumers. Called by the server
 * runtime at startup, and by the test helpers; not for use in app code.
 */
export function setJobs(jobs: Jobs): void {
	const holder = globalThis as unknown as Record<symbol, Jobs>;
	holder[REGISTRY] = { crons: [...jobs.crons], queues: [...jobs.queues] };
}

/** The distinct schedules of the site's cron jobs. */
export function cronSchedules(): string[] {
	return [...new Set(registry().crons.map((job) => job.schedule))];
}

/**
 * Runs the cron jobs with a schedule, e.g. when the platform triggers it.
 * Every job runs, even when one fails; the failures are thrown together.
 */
export async function runCron(schedule: string, scheduledTime: Date = new Date()): Promise<void> {
	const jobs = registry().crons.filter((job) => job.schedule === schedule);
	if (!jobs.length) {
		throw new Error(`There is no cron job with the schedule "${schedule}".`);
	}
	const results = await Promise.allSettled(
		jobs.map(async (job) => (await job.handler()).default({ cron: schedule, scheduledTime })),
	);
	const errors = results.flatMap((r) => (r.status === "rejected" ? [r.reason] : []));
	if (errors.length === 1) throw errors[0];
	if (errors.length) throw new AggregateError(errors, `${errors.length} cron jobs failed`);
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
 * Runs the site's cron jobs on schedule in this process, checking at the
 * start of each minute (UTC). For runtimes without platform cron triggers,
 * e.g. Node. Returns a function that stops it.
 */
export function startCrons(): () => void {
	const parsed = new Map<string, Cron>();
	for (const schedule of cronSchedules()) parsed.set(schedule, parseCron(schedule));
	if (!parsed.size) return () => {};

	let timer: ReturnType<typeof setTimeout> | undefined;
	const tick = () => {
		const now = new Date();
		now.setUTCSeconds(0, 0);
		for (const [schedule, cron] of parsed) {
			if (cronMatches(cron, now)) {
				runCron(schedule, now).catch((error) => {
					console.error(`[torpor] The cron job "${schedule}" failed:`, error);
				});
			}
		}
		schedule();
	};
	const schedule = () => {
		// A little after the minute starts, so the clock has reached it
		timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
	};
	schedule();
	return () => clearTimeout(timer);
}
