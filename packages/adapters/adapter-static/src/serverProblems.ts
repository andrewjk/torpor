import type { BuildResult } from "@torpor/build";

/**
 * Lists the parts of a built site that won't work on a static host: pages
 * that weren't prerendered, `+server` endpoints, and form actions.
 */
export default function serverProblems(result: BuildResult): string[] {
	const problems: string[] = [];
	for (const page of result.notPrerendered) {
		problems.push(`The page "${page.path}" wasn't prerendered (${page.reason})`);
	}
	for (const endpoint of result.endpoints) {
		problems.push(`The endpoint "${endpoint}" needs a server to run`);
	}
	for (const page of result.actions) {
		problems.push(`The page "${page}" has form actions, which need a server to post to`);
	}
	return problems;
}
