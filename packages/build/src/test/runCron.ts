import { runCron as run, setJobs } from "../services/jobs";
import type Site from "../site/Site";
import { useTestDrivers } from "./runTest";
import siteJobs from "./siteJobs";

/**
 * Runs a site's cron jobs with a schedule, as the platform would when it's
 * due, with the same drivers as `runTest`
 * @param site The site configuration, with its cron jobs added
 * @param schedule The jobs' schedule, e.g. `"0 3 * * *"`
 * @param scheduledTime When the run was due (default now)
 */
export default async function runCron(
	site: Site,
	schedule: string,
	scheduledTime?: Date,
): Promise<void> {
	useTestDrivers(site);
	setJobs(siteJobs(site));
	await run(schedule, scheduledTime);
}
