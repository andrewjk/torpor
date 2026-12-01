#! /usr/bin/env node
import chalk from "chalk";
import fs from "node:fs";
import path from "node:path";
import check from "../check";
import checkFile from "../checkFile";
import emitLibrary from "../emitLibrary";
import printErrors from "../printErrors";
import type Diagnostic from "../types/Diagnostic";
import warnStaleView from "../warnStaleView";

// Warn before checking when the compiler dist is older than its src (results
// would describe stale compiler output)
warnStaleView();

let errors: Diagnostic[] = [];

let pathArg = process.argv[2];
if (pathArg === "--emit") {
	// Prepare components for a package: `torp-check --emit <src> <out>`
	const [srcArg, outArg] = process.argv.slice(3);
	if (!srcArg || !outArg) {
		console.log("Usage: torp-check --emit <src> <out>");
		process.exitCode = 1;
	} else {
		pathArg = path.resolve(srcArg);
		errors = emitLibrary(pathArg, path.resolve(outArg));
	}
} else if (!pathArg) {
	pathArg = process.cwd();
	errors = check(pathArg);
} else {
	if (!fs.existsSync(pathArg)) {
		pathArg = path.join(process.cwd(), pathArg);
	}
	if (!fs.existsSync(pathArg)) {
		console.log("Path not found", process.argv[2]);
	} else if (fs.lstatSync(pathArg).isDirectory()) {
		errors = check(pathArg);
	} else {
		errors = checkFile(pathArg);
	}
}

if (errors.length > 0) {
	console.log();
	printErrors(path.dirname(pathArg), errors);
	console.log(`Found ${chalk.red(errors.length)} error${errors.length === 1 ? "" : "s"}`);
	// A failing check should fail the command (and any CI step running it)
	process.exitCode = 1;
} else {
	console.log("No errors found");
}
