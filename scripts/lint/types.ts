/**
 * Linter-agnostic diagnostic produced by a Linter and consumed by processors and
 * the formatter.
 *
 * Numeric values follow ESLint's severity numbering. Seatbelt only ratchets countable
 * errors (`LINT_SEVERITY.ERROR` with a non-null ruleID).
 */
const LINT_SEVERITY = {
    WARNING: 1,
    ERROR: 2,
} as const;

type LintSeverity = (typeof LINT_SEVERITY)[keyof typeof LINT_SEVERITY];

type LintMessage = {
    filePath: string;
    ruleID: string | null;
    severity: LintSeverity;
    message: string;
    line: number;
    column: number;
    /** The rule name a disable comment must use when it differs from the ESLint ID, like `hosted/<rule>`. */
    disableID?: string;
    /** The byte range [start, end) of an unused disable directive, or of the rule name inside it. */
    range?: [number, number];
    endLine?: number;
    endColumn?: number;
    suggestions?: unknown;
    fix?: unknown;
};

type LintFileResult = {
    filePath: string;
    messages: LintMessage[];
    source?: string;
};

type LinterResult = {
    files: LintFileResult[];
    /** Non-zero when the linter itself crashed or rejected the config. */
    exitCode: number;
    /** Stderr from the linter process, for surfacing crashes. */
    stderr: string;
};

type ProcessorContext = {
    projectRoot: string;
    lintedFiles: string[];
    /** Unsaved editor text by file path, so the language server wrapper never reads stale content from disk. */
    sources?: ReadonlyMap<string, string>;
};

type FormatterResult = {
    text: string;
    errorCount: number;
    warningCount: number;
};

type SeatbeltRuleSet = 'all' | Set<string>;

type SeatbeltOptions = {
    seatbeltFile: string;
    projectRoot: string;
    disable: boolean;
    frozen: boolean;
    readOnly: boolean;
    allowIncreaseRules: SeatbeltRuleSet;
    keepRules: SeatbeltRuleSet;
    quiet: boolean;
    verbose: boolean;
};

export {LINT_SEVERITY};
export type {FormatterResult, LintFileResult, LintMessage, LintSeverity, LinterResult, ProcessorContext, SeatbeltOptions, SeatbeltRuleSet};
