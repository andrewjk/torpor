import { type CompileErrorCode, compileErrorUrl } from "@torpor/view/compile";
import chalk from "chalk";
import path from "node:path";
import type Diagnostic from "./types/Diagnostic";

export default function printErrors(folder: string, errors: Diagnostic[]): void {
	errors.sort((a, b) => a.path.localeCompare(b.path));

	for (let error of errors) {
		// Ranges count from 0, as the language server's do; editors and tsc
		// show lines and columns counting from 1
		const line = error.range.start.line + 1;
		const column = Math.max(error.range.start.character, 0) + 1;
		console.log(
			`${chalk.green(path.relative(folder, error.path))}:${chalk.yellow(line)}:${chalk.yellow(column)} - ${chalk.red("error")}${formatCode(error.code)}: ${error.message}`,
		);
		if (error.lineText) {
			// HACK: If I were less lazy I'd replace tabs with 4 spaces and adjust positions
			error.lineText = error.lineText.replaceAll("\t", " ");
			console.log(`${chalk.black.bgWhite(line)} ${error.lineText}`);
			let numberLength = line.toString().length;
			// Kept within the line, so a bad position can't crash the printing
			let lineLength = error.lineText.length;
			let spacerLength = clamp(error.range.start.character, 0, lineLength);
			let squiggleEnd =
				error.range.start.line === error.range.end.line ? error.range.end.character : lineLength;
			let squiggleLength = Math.max(1, clamp(squiggleEnd, 0, lineLength) - spacerLength);
			console.log(
				`${chalk.black.bgWhite(" ".repeat(numberLength))} ${" ".repeat(spacerLength)}${chalk.red("~").repeat(squiggleLength)}`,
			);
		}
		if (typeof error.code === "string") {
			console.log(chalk.gray(`See ${compileErrorUrl(error.code as CompileErrorCode)}`));
		}
		console.log();
	}
}

/** Shows a TypeScript error number as `TS1234`, and a Torpor code as is */
function formatCode(code: number | string | undefined): string {
	if (code === undefined) return "";
	return chalk.gray(typeof code === "number" ? ` TS${code}` : ` ${code}`);
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}
