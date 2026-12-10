/**
 * Per-file error baseline for a TypeScript project that still has known errors.
 *
 * The native app project has known errors. They are counted per file and compared with a checked-in baseline: a file
 * that isn't in the baseline, or has more errors than recorded, fails the typecheck. A count only goes up when a run is
 * told to record it (see `planBaselineRun`). Line numbers and error codes are deliberately ignored, because fixing one
 * error can uncover another in the same file and the net count is what matters.
 *
 * The one exception is an import that doesn't resolve. Web-only files are named `.web`, so in the native project an
 * unresolved import means shared code imports a file that iOS and Android don't have, which breaks their bundles. Those
 * errors always fail and are never counted into the baseline, and a run that has one doesn't write the baseline at all.
 */
import TSVUtils from './TSVUtils';

const BASELINE_FILE_HEADER = `# Known errors per file in the native TypeScript project (tsconfig.app.native.json).
# A new file or a higher count fails \`npm run typecheck\`. Lower counts are written back automatically on main.
# Imports that don't resolve (TS2307, TS2882) are never recorded here: they always fail.
# docs: contributingGuides/philosophies/CROSS-PLATFORM.md#native-typecheck-baseline`;

// tsc prints a located error as `path(line,col): error TS1234: message` when the output isn't a terminal.
const LOCATED_ERROR_REGEX = /^(.+?)\(\d+,\d+\): error TS\d+:/;
const ERROR_REGEX = /^error TS\d+:|: error TS\d+:/;

// TS2307 is an `import`, `export from`, `import()` or `import type` of a module that can't be found, and TS2882 is the same
// for a side-effect import. A `require()` of a missing module is not a type error, so this can't catch it.
const MISSING_MODULE_ERROR_REGEX = /^.+?\(\d+,\d+\): error TS(?:2307|2882):/;

// tsc exits with 0 when it finds no errors and with 1 when it reports some, because the native project sets `noEmit`. Any other
// code means it crashed (a Go panic exits with 2) or was killed (128 + the signal number), so it may have printed only part of its errors.
const FINISHED_EXIT_CODES = new Set([0, 1]);

const UPDATE_ALL = 'all' as const;
const UPDATE_FORMS = '`TYPECHECK_BASELINE_UPDATE=<path>[,<path>...]` updates the rows for those files, and `TYPECHECK_BASELINE_UPDATE=ALL` rewrites every row';

type ParsedErrors = {
    /** Every error message grouped by file, including the indented lines that continue a message */
    errorsByFile: Map<string, string[]>;

    /** Errors tsc reports without a file, such as a missing tsconfig. These can never be baselined. */
    unlocatedErrors: string[];
};

type SeparatedErrors = {
    /** The errors a baseline can cover, grouped by file */
    baselineErrorsByFile: Map<string, string[]>;

    /** Unresolved imports, which fail whatever the baseline says */
    missingModuleErrors: string[];
};

/** Which rows an update may rewrite: every row, or the rows for the named files */
type UpdateScope = typeof UPDATE_ALL | Set<string>;

type BaselineUpdate = {
    baseline: Map<string, number>;

    /** The rows that changed, with 0 standing for a row that doesn't exist */
    changed: FileCount[];

    /** Named files that have no errors and no row, which is a typo when the file doesn't exist either */
    unknownFiles: string[];
};

type FileCount = {
    file: string;
    count: number;
    allowed: number;
};

type BaselineRunOptions = {
    /** The current error count per file, without unresolved imports */
    counts: Map<string, number>;

    /** The checked-in baseline */
    baseline: Map<string, number>;

    /** The rows `TYPECHECK_BASELINE_UPDATE` names, if it is set */
    updateScope: UpdateScope | undefined;

    /** Whether `TYPECHECK_BASELINE_RECORD_INCREASES` is on */
    shouldRecordIncreases: boolean;

    /** Whether the run is in CI, the only place lower counts are written back */
    isCI: boolean;

    /** Whether the run has unresolved imports (TS2307, TS2882) */
    hasMissingModuleErrors: boolean;

    /** Whether a path named in the update scope exists, relative to the repo root */
    fileExists: (file: string) => boolean;
};

type BaselineRun = {
    passed: boolean;

    /** The baseline to write back, or undefined when the file stays as it is */
    baselineToWrite: Map<string, number> | undefined;

    /** The result of `TYPECHECK_BASELINE_UPDATE`, or undefined when it isn't set or the write is blocked */
    update: BaselineUpdate | undefined;

    /** Files the update names that don't exist and have no row. When there are any, nothing else is done. */
    missingFiles: string[];

    /** Files over the baseline whose higher counts are written to it */
    recorded: FileCount[];

    /** Files over the baseline, which fail the run */
    exceeded: FileCount[];

    /** Files under the baseline */
    improved: FileCount[];

    /** Whether the lower counts are written to the baseline */
    isTightened: boolean;

    /** Whether an update, recorded increases or tightening was asked for and skipped because imports don't resolve */
    isWriteBlocked: boolean;
};

type BaselineComparison = {
    /** Files with more errors than the baseline allows, including files that aren't in it at all */
    exceeded: FileCount[];

    /** Files with fewer errors than the baseline records, including files that no longer have any */
    improved: FileCount[];
};

/** Whether tsc ran to the end, so the errors it printed are all of them and can be compared with the baseline or written to it. */
function isFinishedRun(exitCode: number): boolean {
    return FINISHED_EXIT_CODES.has(exitCode);
}

function parseErrors(output: string): ParsedErrors {
    const errorsByFile = new Map<string, string[]>();
    const unlocatedErrors: string[] = [];
    let currentMessages: string[] | undefined;

    for (const line of output.split(/\r?\n/)) {
        const locatedMatch = LOCATED_ERROR_REGEX.exec(line);
        if (locatedMatch) {
            const file = locatedMatch[1].replaceAll('\\', '/');
            currentMessages = errorsByFile.get(file) ?? [];
            errorsByFile.set(file, currentMessages);
            currentMessages.push(line);
            continue;
        }
        if (ERROR_REGEX.test(line)) {
            unlocatedErrors.push(line);
            currentMessages = unlocatedErrors;
            continue;
        }
        // tsc indents the lines that continue the previous message, such as the elaboration of a type mismatch.
        if (currentMessages && /^\s+\S/.test(line)) {
            const previousMessage = currentMessages.pop() ?? '';
            currentMessages.push(`${previousMessage}\n${line}`);
            continue;
        }
        currentMessages = undefined;
    }

    return {errorsByFile, unlocatedErrors};
}

/** Take unresolved imports out of the per-file errors, so they are never counted into or against the baseline. */
function separateMissingModuleErrors(errorsByFile: Map<string, string[]>): SeparatedErrors {
    const baselineErrorsByFile = new Map<string, string[]>();
    const missingModuleErrors: string[] = [];

    for (const [file, messages] of errorsByFile) {
        const baselineErrors = messages.filter((message) => !MISSING_MODULE_ERROR_REGEX.test(message));
        missingModuleErrors.push(...messages.filter((message) => MISSING_MODULE_ERROR_REGEX.test(message)));
        if (baselineErrors.length > 0) {
            baselineErrorsByFile.set(file, baselineErrors);
        }
    }

    return {baselineErrorsByFile, missingModuleErrors};
}

function countErrors(errorsByFile: Map<string, string[]>): Map<string, number> {
    return new Map([...errorsByFile].map(([file, messages]) => [file, messages.length]));
}

function parseBaseline(text: string): Map<string, number> {
    const baseline = new Map<string, number>();
    for (const [index, row] of TSVUtils.parse(text).rows.entries()) {
        const [file, count] = row.cells;
        if (row.cells.length !== 2 || typeof file !== 'string' || typeof count !== 'number' || !Number.isInteger(count) || count < 1) {
            throw new Error(`Invalid typecheck baseline row ${index + 1}: expected a JSON file path and a positive integer error count.`);
        }
        baseline.set(file, count);
    }
    return baseline;
}

function serializeBaseline(counts: Map<string, number>): string {
    const rows = [...counts].filter(([, count]) => count > 0).map(([file, count]) => ({cells: [file, count], comments: ''}));
    return TSVUtils.serialize({leadingComments: BASELINE_FILE_HEADER, trailingComments: '', rows}, {sort: true});
}

function compareByFile(left: FileCount, right: FileCount): number {
    return left.file.localeCompare(right.file);
}

function compareWithBaseline(counts: Map<string, number>, baseline: Map<string, number>): BaselineComparison {
    const exceeded: FileCount[] = [];
    const improved: FileCount[] = [];

    for (const [file, count] of counts) {
        const allowed = baseline.get(file) ?? 0;
        if (count > allowed) {
            exceeded.push({file, count, allowed});
        } else if (count < allowed) {
            improved.push({file, count, allowed});
        }
    }
    for (const [file, allowed] of baseline) {
        if (!counts.has(file)) {
            improved.push({file, count: 0, allowed});
        }
    }

    return {exceeded: exceeded.sort(compareByFile), improved: improved.sort(compareByFile)};
}

/**
 * Read `TYPECHECK_BASELINE_UPDATE`. An update has to say what it covers, the way `SEATBELT_INCREASE` names a rule: a
 * value like `1` would rewrite every row and absorb new errors in files the change never meant to re-baseline.
 */
function parseUpdateScope(value: string | undefined): UpdateScope | undefined {
    const trimmedValue = value?.trim();
    if (!trimmedValue) {
        return undefined;
    }
    if (trimmedValue.toLowerCase() === UPDATE_ALL) {
        return UPDATE_ALL;
    }
    if (/^(?:1|true|yes)$/i.test(trimmedValue)) {
        throw new Error(`TYPECHECK_BASELINE_UPDATE=${trimmedValue} doesn't say which rows to update: ${UPDATE_FORMS}.`);
    }
    const files = trimmedValue
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((file) => file.replaceAll('\\', '/').replace(/^\.\//, ''));
    return new Set(files);
}

/**
 * Set the rows in scope to the current counts, adding and removing rows as needed. Rows out of scope are returned as
 * they are, so a file that wasn't named still fails when it has more errors than its row allows.
 */
function updateBaseline(baseline: Map<string, number>, counts: Map<string, number>, scope: UpdateScope): BaselineUpdate {
    const files = scope === UPDATE_ALL ? new Set([...baseline.keys(), ...counts.keys()]) : scope;
    const updated = new Map(baseline);
    const changed: FileCount[] = [];
    const unknownFiles: string[] = [];

    for (const file of files) {
        const allowed = baseline.get(file) ?? 0;
        const count = counts.get(file) ?? 0;
        if (allowed === 0 && count === 0) {
            unknownFiles.push(file);
            continue;
        }
        if (count === allowed) {
            continue;
        }
        if (count > 0) {
            updated.set(file, count);
        } else {
            updated.delete(file);
        }
        changed.push({file, count, allowed});
    }

    return {baseline: updated, changed: changed.sort(compareByFile), unknownFiles};
}

/** Lower every count that went down, and drop files that no longer have errors, without raising anything. */
function tightenBaseline(baseline: Map<string, number>, counts: Map<string, number>): Map<string, number> {
    const tightened = new Map<string, number>();
    for (const [file, allowed] of baseline) {
        const count = Math.min(allowed, counts.get(file) ?? 0);
        if (count > 0) {
            tightened.set(file, count);
        }
    }
    return tightened;
}

/**
 * Read `TYPECHECK_BASELINE_RECORD_INCREASES`, which is on only for `1` or `true`, so `0` and `false` leave it off.
 */
function parseRecordIncreases(value: string | undefined): boolean {
    return /^(?:1|true)$/i.test(value?.trim() ?? '');
}

/**
 * Decide what a native typecheck run passes, fails and writes, given its counts and the modes it runs in.
 *
 * An unresolved import types everything it imports as `any`, which hides errors, so a run that has one writes nothing:
 * not the update, not the recorded increases and not the lower counts. It compares with the checked-in baseline and fails.
 */
function planBaselineRun({counts, baseline, updateScope, shouldRecordIncreases, isCI, hasMissingModuleErrors, fileExists}: BaselineRunOptions): BaselineRun {
    const canWrite = !hasMissingModuleErrors;
    let current = baseline;
    let update: BaselineUpdate | undefined;
    let shouldWrite = false;

    if (updateScope && canWrite) {
        update = updateBaseline(baseline, counts, updateScope);
        // A file with no errors and no row is fine when it exists, which is what running the same update twice looks like.
        const missingFiles = update.unknownFiles.filter((file) => !fileExists(file));
        if (missingFiles.length > 0) {
            return {
                passed: false,
                baselineToWrite: undefined,
                update: undefined,
                missingFiles,
                recorded: [],
                exceeded: [],
                improved: [],
                isTightened: false,
                isWriteBlocked: false,
            };
        }
        current = update.baseline;
        shouldWrite = true;
    }

    const comparison = compareWithBaseline(counts, current);
    const shouldRecord = shouldRecordIncreases && canWrite;
    const recorded = shouldRecord ? comparison.exceeded : [];
    const exceeded = shouldRecord ? [] : comparison.exceeded;

    if (recorded.length > 0) {
        current = updateBaseline(current, counts, new Set(recorded.map(({file}) => file))).baseline;
        shouldWrite = true;
    }

    const isTightened = isCI && canWrite && comparison.improved.length > 0;
    if (isTightened) {
        current = tightenBaseline(current, counts);
        shouldWrite = true;
    }

    return {
        passed: exceeded.length === 0 && !hasMissingModuleErrors,
        baselineToWrite: shouldWrite ? current : undefined,
        update,
        missingFiles: [],
        recorded,
        exceeded,
        improved: comparison.improved,
        isTightened,
        isWriteBlocked: hasMissingModuleErrors && (updateScope !== undefined || shouldRecordIncreases || (isCI && comparison.improved.length > 0)),
    };
}

const TypecheckBaseline = {
    UPDATE_ALL,
    UPDATE_FORMS,
    isFinishedRun,
    parseErrors,
    separateMissingModuleErrors,
    countErrors,
    parseBaseline,
    serializeBaseline,
    compareWithBaseline,
    parseUpdateScope,
    updateBaseline,
    tightenBaseline,
    parseRecordIncreases,
    planBaselineRun,
};

export default TypecheckBaseline;
export type {BaselineComparison, BaselineRun, BaselineRunOptions, BaselineUpdate, FileCount, ParsedErrors, SeparatedErrors, UpdateScope};
