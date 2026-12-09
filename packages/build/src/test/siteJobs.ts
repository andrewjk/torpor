import path from "node:path";
import type { Jobs } from "../services/jobs";
import type Site from "../site/Site";

/** A site's cron jobs and queue consumers, loaded from its files as the server would. */
export default function siteJobs(site: Site): Jobs {
	const load = (file: string | undefined, handler: any) => async () =>
		file ? await import(/* @vite-ignore */ path.join(site.root, file)) : { default: handler };
	return {
		crons: site.crons.map((job) => ({
			schedule: job.schedule,
			handler: load(job.file, job.handler),
		})),
		queues: site.queueConsumers.map((job) => ({
			name: job.name,
			handler: load(job.file, job.handler),
		})),
	};
}
