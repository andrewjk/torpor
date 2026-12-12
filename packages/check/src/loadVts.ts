import tsvfs from "@typescript/vfs";
import fs from "node:fs";
import path from "path";
import type { LanguageService } from "typescript";
import loadTypeScriptModule, { type TypeScriptModule } from "./typescriptLoader";
import type SourceMap from "./types/SourceMap";
import type VirtualTypeScript from "./types/VirtualTypeScript";

let vts: VirtualTypeScript = {
	// @ts-ignore This will definitely be set
	ts: undefined,
	// @ts-ignore This will definitely be set
	env: undefined,
	// @ts-ignore This will definitely be set
	lang: undefined,
	projectRoot: "",
	configPath: undefined,
	// This is just the default config, it should be overwritten by the one from
	// the user's tsconfig.json (it's built in loadVts, once the TypeScript
	// module -- which owns the compiler enums -- has been loaded)
	config: {
		options: {},
		include: [],
		exclude: [],
	},
	virtualFiles: new Map<string, string>(),
	virtualFileMaps: new Map<string, { sourceFile: string; map: SourceMap[] }>(),
};

export default function loadVts(vtsPath: string): VirtualTypeScript | undefined {
	if (vts.env === undefined) {
		// If using imports where the types don't directly match up to
		// their FS representation (like the imports for node) then use
		// triple-slash directives to make sure globals are set up
		// first.
		//const content = `
		//	/// <reference types="node" />
		//	import * as path from 'path';
		//	path.`.replaceAll(/\s+/, " ").trim();

		// By providing a project root, the system knows how to resolve
		// node_modules correctly
		vts.projectRoot = path.join(vtsPath, ".");
		while (vts.projectRoot && !fs.existsSync(path.join(vts.projectRoot, "node_modules"))) {
			vts.projectRoot = path.join(vts.projectRoot, "..");
		}
		if (!vts.projectRoot) {
			console.log("No project root found");
			return;
		}

		// The TypeScript module to check with: the project's own version when
		// it provides the compiler API, otherwise the one bundled with this
		// package (TypeScript 7's native package does not)
		const ts = loadTypeScriptModule(vts.projectRoot);
		vts.ts = ts;

		// The default config, used when the user's tsconfig.json can't be read
		vts.config = {
			options: {
				target: ts.ScriptTarget.ES2022,
				module: ts.ModuleKind.ESNext,
				moduleResolution: ts.ModuleResolutionKind.Bundler,
				esModuleInterop: true,
			},
			include: [],
			exclude: [],
		};

		// Maybe load tsconfig from a file. A check is one run, so it's read
		// once (the language server rebuilds its environment when it changes)
		try {
			let fileConfig = loadTypeScriptConfig(ts, vtsPath);
			if (fileConfig?.options) {
				vts.config = {
					options: fileConfig.options,
					include: fileConfig.raw.include ?? [],
					exclude: fileConfig.raw.exclude ?? [],
				};
			}
		} catch {
			console.log("No tsconfig.json file found, using default");
		}

		// Components a package ships are declared in `Name.d.torp.ts` files
		vts.config.options.allowArbitraryExtensions = true;

		const system = tsvfs.createFSBackedSystem(vts.virtualFiles, vts.projectRoot, ts);
		vts.env = tsvfs.createVirtualTypeScriptEnvironment(system, [], ts, vts.config.options);
		vts.lang = vts.env.languageService as LanguageService;

		console.log("Torpor type checking loaded");
	}
	return vts;
}

/**
 * Loads the tsconfig.json nearest to the checked folder (or file), as tsc
 * finds it, so that a subfolder's own config is used. Its paths are relative
 * to its own folder.
 */
function loadTypeScriptConfig(
	ts: TypeScriptModule,
	vtsPath: string,
): Record<string, any> | undefined {
	const searchFolder =
		fs.existsSync(vtsPath) && fs.statSync(vtsPath).isFile() ? path.dirname(vtsPath) : vtsPath;
	const configFileName = ts.findConfigFile(searchFolder, (fileName) => ts.sys.fileExists(fileName));
	if (configFileName) {
		vts.configPath = path.dirname(configFileName);
		const configFile = ts.readConfigFile(configFileName, (fileName) => ts.sys.readFile(fileName));
		return ts.parseJsonConfigFileContent(configFile.config, ts.sys, vts.configPath);
	}
}
