import tsvfs from "@typescript/vfs";
import chalk from "chalk";
import path from "node:path";
import findFiles from "./findFiles";
import { loadDocument } from "./loadDocument";
import loadVts from "./loadVts";
import processErrors from "./processErrors";
import type Diagnostic from "./types/Diagnostic";

export default function check(folder: string): Diagnostic[] {
	// Absolute, so that the virtual files' imports resolve
	folder = path.resolve(folder);
	console.log("Checking files in", folder);

	const vts = loadVts(folder);
	if (vts === undefined) {
		return [];
	}

	// The compiler module the project is checked with (already loaded by
	// loadVts)
	const ts = vts.ts;

	// The tsconfig's paths are relative to its own folder
	const files = findFiles(
		folder,
		vts.configPath ?? folder,
		vts.config.include,
		vts.config.exclude,
		vts.config.options.allowJs === true,
	);
	console.log(`Found ${chalk.green(files.length)} file${files.length === 1 ? "" : "s"} to check`);

	let errors: Diagnostic[] = [];

	// Transform files and gather transform errors
	for (let file of files) {
		file = path.join(folder, file);
		const loaded = loadDocument(file);
		if (!loaded.ok) {
			errors.push(...loaded.errors);
		}
	}

	// Build the typescript program with all compiling files
	const host = tsvfs.createVirtualCompilerHost(vts.env.sys, vts.config.options, ts);
	const program = ts.createProgram({
		rootNames: [...vts.virtualFiles.keys()],
		options: vts.config.options,
		host: host.compilerHost,
	});

	// Get typescript to check the compiled files
	const compileErrors = program
		.getSemanticDiagnostics()
		.concat(program.getDeclarationDiagnostics())
		.concat(program.getConfigFileParsingDiagnostics())
		.concat(program.getGlobalDiagnostics())
		.concat(program.getOptionsDiagnostics())
		.concat(program.getSyntacticDiagnostics());
	errors.push(...processErrors(vts, compileErrors));

	return errors;
}
