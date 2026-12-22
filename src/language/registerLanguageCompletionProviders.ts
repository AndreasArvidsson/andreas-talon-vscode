import type { CompletionItemProvider, Position, TextDocument } from "vscode";
import {
    CompletionItem,
    CompletionItemKind,
    Disposable,
    Range,
    languages,
    workspace,
} from "vscode";
import type { TalonMatchPrefix } from "./matchers";
import {
    getPythonPrefixAtPosition,
    getTalonPrefixAtPosition,
} from "./matchers";
import { searchInWorkspace } from "./searchInWorkspace";
import { searchInDefaultTalonActions } from "./talonDefaultActions";

interface LanguageCompletionProvider extends CompletionItemProvider {
    readonly languageId: string;
    readonly triggererCharacters: string[];
}

abstract class TalonBaseCompletionProvider implements LanguageCompletionProvider {
    public abstract languageId: string;
    public readonly triggererCharacters = ["."];

    public async provideCompletionItems(
        document: TextDocument,
        position: Position,
    ): Promise<CompletionItem[]> {
        const workspaceFolder = workspace.getWorkspaceFolder(document.uri);
        if (!workspaceFolder) {
            return [];
        }

        const match = this.getPrefixAtPosition(document, position);
        if (!match) {
            return [];
        }

        const defaultValues = searchInDefaultTalonActions(match).map(
            (a) => a.name,
        );
        const workspaceResults = await searchInWorkspace(
            workspaceFolder,
            match,
        );
        const workspaceValues = workspaceResults.map((r) => r.name);
        const values = defaultValues.concat(workspaceValues);

        const range = new Range(
            position.translate(undefined, -match.prefix.length),
            position,
        );

        const kind =
            match.type === "action"
                ? CompletionItemKind.Function
                : CompletionItemKind.Value;

        return Array.from(new Set(values)).map((label) => {
            const item = new CompletionItem(label, kind);
            item.range = range;
            return item;
        });
    }

    protected abstract getPrefixAtPosition(
        document: TextDocument,
        position: Position,
    ): TalonMatchPrefix | undefined;
}

class TalonCompletionProvider extends TalonBaseCompletionProvider {
    public readonly languageId = "talon";

    protected getPrefixAtPosition(
        document: TextDocument,
        position: Position,
    ): TalonMatchPrefix | undefined {
        return getTalonPrefixAtPosition(document, position);
    }
}

class PythonCompletionProvider extends TalonBaseCompletionProvider {
    public readonly languageId = "python";

    protected getPrefixAtPosition(
        document: TextDocument,
        position: Position,
    ): TalonMatchPrefix | undefined {
        return getPythonPrefixAtPosition(document, position);
    }
}

class SnippetCompletionProvider implements LanguageCompletionProvider {
    public readonly languageId = "snippet";
    public readonly triggererCharacters = ["."];

    public provideCompletionItems(
        document: TextDocument,
        position: Position,
    ): CompletionItem[] {
        const line = document.lineAt(position.line);

        if (line.firstNonWhitespaceCharacterIndex !== 0) {
            return [];
        }

        const precedingText = line.text.slice(0, position.character);
        const variableMatch = /^\$(\d+)\.(.*)/u.exec(precedingText);

        const { fields, prefix, range } = ((): {
            fields: string[];
            prefix: string;
            range: Range;
        } => {
            if (variableMatch != null) {
                const [_1, _2, matchPrefix] = variableMatch;
                return {
                    prefix: matchPrefix,
                    fields: [
                        "insertionFormatter",
                        "wrapperPhrase",
                        "wrapperScope",
                    ],
                    range: new Range(
                        position.translate(undefined, -matchPrefix.length),
                        position,
                    ),
                };
            }
            return {
                prefix: precedingText,
                fields: ["name", "phrase", "insertionScope", "language"],
                range: new Range(position.with(undefined, 0), position),
            };
        })();

        return fields
            .filter((f) => f.startsWith(prefix))
            .map((field) => {
                const item = new CompletionItem(
                    field,
                    CompletionItemKind.Field,
                );
                item.range = range;
                item.insertText = `${field}: `;
                return item;
            });
    }
}

function registerCompletionProvider(
    provider: LanguageCompletionProvider,
): Disposable {
    return languages.registerCompletionItemProvider(
        provider.languageId,
        provider,
        ...provider.triggererCharacters,
    );
}

export function registerLanguageCompletionProviders(): Disposable {
    return Disposable.from(
        registerCompletionProvider(new TalonCompletionProvider()),
        registerCompletionProvider(new PythonCompletionProvider()),
        registerCompletionProvider(new SnippetCompletionProvider()),
    );
}
