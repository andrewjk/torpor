import path from "node:path";
import type Diagnostic from "./types/Diagnostic";
import validateScript from "./validateScript";

export default function check(file: string): Diagnostic[] {
	// Absolute, so that the virtual files' imports resolve
	file = path.resolve(file);
	console.log("Checking file", file);

	return validateScript(file);
}
