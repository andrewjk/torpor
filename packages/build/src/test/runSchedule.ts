import { runSchedule as run, setJobs } from "../services/jobs";
import type Site from "../site/Site";
import { useTestDrivers } from "./runTest";
import siteJobs from "./siteJobs";

/**
 * Runs a site's schedules with a cron expression, as the platform would when
 * it's due, with the same drivers as `runTest`
 * @param site The site configuration, with its schedules added
 * @param cron When the schedules run, e.g. `"0 3 * * *"`
 * @param scheduledTime When the run was due (default now)
 */
export default async function runSchedule(
	site: Site,
	cron: string,
	scheduledTime?: Date,
): Promise<void> {
	useTestDrivers(site);
	setJobs(siteJobs(site));
	await run(cron, scheduledTime);
}
