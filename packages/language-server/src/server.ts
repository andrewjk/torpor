import url from "node:url";
import { TextDocument } from "vscode-languageserver-textdocument";
import {
	CodeActionKind,
	CompletionList,
	Diagnostic,
	DidChangeWatchedFilesNotification,
	InitializeParams,
	ProposedFeatures,
	SemanticTokensRangeRequest,
	SemanticTokensRequest,
	TextDocumentSyncKind,
	TextDocuments,
	createConnection,
} from "vscode-languageserver/node";
//import { getSemanticTokensLegend } from "./getSemanticTokensLegend";
import { LanguageModes, getLanguageModes } from "./languageModes";
import getDocumentSymbols from "./script/getDocumentSymbols";
import getImplementation from "./script/getImplementation";
import getSelectionRanges from "./script/getSelectionRanges";
import getSemanticTokens from "./script/getSemanticTokens";
import { affectsTypeScriptEnv, resetTypeScriptEnv } from "./script/loadDocument";

/**
 * Starts the Torpor language server on the current process, wiring up all
 * handlers to a new connection.
 *
 * The transport (stdio, node-ipc or socket) is detected from the command
 * line arguments, with the `torpor-lsp` bin defaulting to stdio.
 */
export function start(): void {
	// Create a connection for the server. The connection uses Node's IPC as a
	// transport. Also include all preview / proposed LSP features
	const connection = createConnection(ProposedFeatures.all);

	// Create a simple text document manager. The text document manager supports
	// full document sync only
	const documents: TextDocuments<TextDocument> = new TextDocuments(TextDocument);

	let languageModes: LanguageModes;
	let canWatchFiles = false;

	connection.onInitialize((params: InitializeParams) => {
		languageModes = getLanguageModes();
		canWatchFiles =
			params.capabilities.workspace?.didChangeWatchedFiles?.dynamicRegistration === true;

		documents.onDidClose((e) => {
			languageModes.onDocumentRemoved(e.document);
		});
		connection.onShutdown(() => {
			languageModes.dispose();
		});

		return {
			capabilities: {
				textDocumentSync: TextDocumentSyncKind.Full,
				completionProvider: {
					resolveProvider: false,
					triggerCharacters: [".", "$"],
					completionItem: {
						labelDetailsSupport: true,
					},
				},
				// We only produce quick fixes (TypeScript code fixes), so restrict
				// the kinds we advertise. Without this, clients treat us as a
				// general provider and ask for `source.fixAll*` actions on every
				// save, which triggers the expensive synchronous compile path.
				codeActionProvider: {
					codeActionKinds: [CodeActionKind.QuickFix],
				},
				hoverProvider: true,
				definitionProvider: true,
				implementationProvider: true,
				// HACK: Implemented these while trying to get `$` completion working
				// They will probably be required at some stage, when I figure out what they are for
				//documentSymbolProvider: true,
				//selectionRangeProvider: true,
				//semanticTokensProvider: {
				//	legend: getSemanticTokensLegend(),
				//	range: true,
				//	full: true,
				//},
			},
		};
	});

	connection.onInitialized(() => {
		// Watch tsconfig files, so the TypeScript environment is rebuilt when
		// the one it was built from changes
		if (canWatchFiles) {
			void connection.client.register(DidChangeWatchedFilesNotification.type, {
				watchers: [{ globPattern: "**/{tsconfig,jsconfig}*.json" }],
			});
		}
	});

	connection.onDidChangeWatchedFiles((change) => {
		const changed = change.changes.some((event) =>
			affectsTypeScriptEnv(url.fileURLToPath(event.uri)),
		);
		if (!changed) return;
		resetTypeScriptEnv();
		connection.console.log("tsconfig changed, reloading Torpor type checking");
		documents.all().forEach((document) => void validateTextDocument(document));
	});

	connection.onDidChangeConfiguration((_change) => {
		// Revalidate all open text documents
		documents.all().forEach((document) => void validateTextDocument(document));
	});

	// The content of a text document has changed. This event is emitted
	// when the text document first opened or when its content has changed.
	documents.onDidChangeContent((change) => {
		void validateTextDocument(change.document);
	});

	async function validateTextDocument(textDocument: TextDocument) {
		try {
			const version = textDocument.version;
			const diagnostics: Diagnostic[] = [];
			if (textDocument.languageId === "torpor") {
				const modes = languageModes.getAllModesInDocument(textDocument);
				const latestTextDocument = documents.get(textDocument.uri);
				if (latestTextDocument && latestTextDocument.version === version) {
					// check no new version has come in after in after the async op
					modes.forEach((mode) => {
						if (mode.doValidation) {
							mode.doValidation(latestTextDocument).forEach((d) => {
								diagnostics.push(d);
							});
						}
					});
					void connection.sendDiagnostics({ uri: latestTextDocument.uri, diagnostics });
				}
			}
		} catch (e) {
			connection.console.error(`Error while validating ${textDocument.uri}`);
			connection.console.error(String(e));
		}
	}

	connection.onCompletion(async (evt, _cancellationToken) => {
		const document = documents.get(evt.textDocument.uri);
		if (!document) {
			return null;
		}

		const mode = languageModes.getModeAtPosition(document, evt.position);
		if (!mode || !mode.doComplete) {
			return CompletionList.create();
		}

		return mode.doComplete(document, evt.position, evt.context);
	});

	connection.onCodeAction(async (evt, _cancellationToken) => {
		const document = documents.get(evt.textDocument.uri);
		if (!document) {
			return null;
		}

		// HACK: Just checking the mode at the start
		const mode = languageModes.getModeAtPosition(document, evt.range.start);
		if (!mode || !mode.doCodeAction) {
			return null;
		}

		return mode.doCodeAction(document, evt.range, evt.context);
	});

	connection.onHover(async (evt, _cancellationToken) => {
		const document = documents.get(evt.textDocument.uri);
		if (!document) {
			return null;
		}

		const mode = languageModes.getModeAtPosition(document, evt.position);
		if (!mode || !mode.doHover) {
			return null;
		}

		return mode.doHover(document, evt.position);
	});

	connection.onDefinition(async (evt, _cancellationToken) => {
		const document = documents.get(evt.textDocument.uri);
		if (!document) {
			return null;
		}

		const mode = languageModes.getModeAtPosition(document, evt.position);
		if (!mode || !mode.doDefinition) {
			return null;
		}

		return mode.doDefinition(document, evt.position);
	});

	connection.onDocumentSymbol((evt, cancellationToken) => {
		const document = documents.get(evt.textDocument.uri);
		if (!document) {
			return null;
		}
		return getDocumentSymbols(document, cancellationToken);
	});

	connection.onImplementation((evt, cancellationToken) => {
		const document = documents.get(evt.textDocument.uri);
		if (!document) {
			return null;
		}
		return getImplementation(document, evt.position, cancellationToken);
	});

	connection.onSelectionRanges((evt, cancellationToken) => {
		const document = documents.get(evt.textDocument.uri);
		if (!document) {
			return null;
		}
		return getSelectionRanges(document, evt.positions, cancellationToken);
	});

	connection.onRequest(SemanticTokensRequest.method, (evt, cancellationToken) => {
		const document = documents.get(evt.textDocument.uri);
		if (!document) {
			return null;
		}
		return getSemanticTokens(document, undefined, cancellationToken);
	});

	connection.onRequest(SemanticTokensRangeRequest.method, (evt, cancellationToken) => {
		const document = documents.get(evt.textDocument.uri);
		if (!document) {
			return null;
		}
		return getSemanticTokens(document, evt.range, cancellationToken);
	});

	// Make the text document manager listen on the connection
	// for open, change and close text document events
	documents.listen(connection);

	// Listen on the connection
	connection.listen();
}
