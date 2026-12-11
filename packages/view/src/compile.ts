import build from "./compile/build";
import buildRestricted from "./compile/build/restricted/buildRestricted";
import buildType from "./compile/buildType";
import parse from "./compile/parse";
import bindDataTemplate from "./compile/parse/bindDataTemplate";
import {
	parseExpressionPrefix,
	RestrictedSyntaxError,
} from "./compile/build/restricted/parseExpression";
import type CompileError from "./compile/types/CompileError";
import type CompileErrorCode from "./compile/types/CompileErrorCode";
import compileErrorUrl from "./compile/utils/compileErrorUrl";
import errorMessages from "./compile/errorMessages";
import type ParseOptions from "./compile/types/ParseOptions";
import type Component from "./types/Component";
import type Template from "./types/Template";

// Parsing and building
export { parse, build, buildType, buildRestricted, bindDataTemplate };
// Stable error codes: the message for each, and its docs entry
export { errorMessages, compileErrorUrl };
// Restricted expression parsing, for hosts that carry manifest strings as
// expression source (e.g. derive requirements in app manifests)
export { parseExpressionPrefix, RestrictedSyntaxError };

export type { Component, Template, CompileError, CompileErrorCode, ParseOptions };
export type { CompileErrorArgs } from "./compile/types/CompileErrorCode";
export type { RestrictedBuildOptions } from "./compile/build/restricted/buildRestricted";
export type {
	RestrictedAttribute,
	RestrictedBuildResult,
	RestrictedComponent,
	RestrictedDynamicAttribute,
	RestrictedExpr,
	RestrictedNode,
	RestrictedProgram,
	RestrictedRequirement,
	RestrictedRequirementKindValidator,
	RestrictedSpecEntry,
	RestrictedStaticAttribute,
} from "./compile/build/restricted/types";
