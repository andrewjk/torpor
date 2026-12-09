import type SourceSpan from "../../types/SourceSpan";
import type Fragment from "../../types/nodes/Fragment";
import { forVarMaskFor } from "../../utils/forVarsReadIn";
import type BuildStatus from "./BuildStatus";

export default function stashRun(
	fragment: Fragment,
	functionStart: string,
	value: string,
	functionEnd: string,
	span: SourceSpan,
	status: BuildStatus,
): void {
	let functionBody = functionStart + value + functionEnd;
	let forVarMask = forVarMaskFor(value, status.forVars);
	fragment.effects.push({
		functionBody,
		spans: [span],
		offsets: [functionStart.length],
		lengths: [value.length],
		forVarMask,
	});
}
