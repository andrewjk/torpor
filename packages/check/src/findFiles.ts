import fg from "fast-glob";
import fs from "node:fs";
import path from "node:path";

/**
 * Finds the files to check in a folder, from its tsconfig `include` and
 * `exclude` paths, matching the files tsc would take:
 *
 * - the paths are relative to the tsconfig's folder, and only the files
 *   inside `folder` are kept (so checking a subfolder checks the part of the
 *   project in it), along with the project's declaration files, which can
 *   declare modules and globals for it (e.g. `declare module "*.torp"`)
 * - a path without wildcards is a folder to take everything from, unless
 *   it's a file (e.g. "site.config.ts")
 * - JavaScript files are only taken when the project allows them (so built
 *   bundles, e.g. under `src/public`, aren't checked)
 *
 * @param folder The folder to check
 * @param configFolder The folder the tsconfig is in, which its paths are relative to
 *
 * @returns The files' paths, relative to `folder` (declaration files outside it start with "..")
 */
export default function findFiles(
	folder: string,
	configFolder: string,
	include: string[],
	exclude: string[],
	allowJs: boolean,
): string[] {
	const toGlob = (f: string) => {
		const isFile =
			!f.includes("*") &&
			fs.statSync(path.resolve(configFolder, f), { throwIfNoEntry: false })?.isFile();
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

	const root = path.resolve(folder);
	return fg
		.globSync(globs, { cwd: configFolder, ignore, absolute: true })
		.map((f) => path.relative(root, f))
		.filter((f) => f.endsWith(".d.ts") || (f !== "" && !f.startsWith("..") && !path.isAbsolute(f)))
		.filter((f) => (allowJs && f.endsWith(".js")) || f.endsWith(".ts") || f.endsWith(".torp"));
}
