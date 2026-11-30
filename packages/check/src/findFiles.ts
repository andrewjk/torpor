import fg from "fast-glob";
import fs from "node:fs";
import path from "node:path";

/**
 * Finds the files to check in a folder, from its tsconfig `include` and
 * `exclude` paths, matching the files tsc would take: a path without
 * wildcards is a folder to take everything from, unless it's a file (e.g.
 * "site.config.ts"), and JavaScript files are only taken when the project
 * allows them (so built bundles, e.g. under `src/public`, aren't checked).
 *
 * @returns The files' paths, relative to the folder
 */
export default function findFiles(
	folder: string,
	include: string[],
	exclude: string[],
	allowJs: boolean,
): string[] {
	const toGlob = (f: string) => {
		const isFile =
			!f.includes("*") && fs.statSync(path.join(folder, f), { throwIfNoEntry: false })?.isFile();
		f = fg.convertPathToPattern(f).replaceAll("\\*", "*");
		if (!f.includes("*") && !isFile) {
			if (!f.endsWith("/")) f += "/";
			f += "**";
		}
		return f;
	};
	const globs = include.map(toGlob);
	if (globs.length === 0) {
		globs.push("**");
	}
	const ignore = exclude.map(toGlob);

	return fg
		.globSync(globs, { cwd: folder, ignore })
		.filter((f) => (allowJs && f.endsWith(".js")) || f.endsWith(".ts") || f.endsWith(".torp"));
}
