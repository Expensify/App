import {describe, expect, it} from 'bun:test';

import TypecheckBaseline from '../../scripts/utils/TypecheckBaseline';

describe('TypecheckBaseline.parseErrors', () => {
    it('groups errors by file and keeps the indented lines that continue a message', () => {
        // Given tsc output with two errors in one file, one of them elaborated over indented lines, and one in another file
        const output = [
            "src/a.ts(1,2): error TS2304: Cannot find name 'document'.",
            "src/a.ts(3,4): error TS2322: Type 'A' is not assignable to type 'B'.",
            "  Property 'x' is missing in type 'A'.",
            "src/b.tsx(5,6): error TS2339: Property 'y' does not exist on type '{}'.",
        ].join('\n');

        // When the output is parsed
        const {errorsByFile, unlocatedErrors} = TypecheckBaseline.parseErrors(output);

        // Then each file has its own errors, and the elaboration stays attached to the error it explains, so it is printed with it
        expect(errorsByFile).toEqual(
            new Map([
                [
                    'src/a.ts',
                    [
                        "src/a.ts(1,2): error TS2304: Cannot find name 'document'.",
                        "src/a.ts(3,4): error TS2322: Type 'A' is not assignable to type 'B'.\n  Property 'x' is missing in type 'A'.",
                    ],
                ],
                ['src/b.tsx', ["src/b.tsx(5,6): error TS2339: Property 'y' does not exist on type '{}'."]],
            ]),
        );
        expect(unlocatedErrors).toEqual([]);
    });

    it('reports errors without a file separately', () => {
        // Given tsc output with an error that has no location, such as a broken tsconfig
        const output = "error TS5083: Cannot read file 'tsconfig.missing.json'.";

        // When the output is parsed
        const {errorsByFile, unlocatedErrors} = TypecheckBaseline.parseErrors(output);

        // Then it is kept apart, because an error without a file can never be covered by a per-file baseline
        expect(errorsByFile.size).toBe(0);
        expect(unlocatedErrors).toEqual([output]);
    });

    it('normalizes Windows path separators', () => {
        // Given an error printed with backslashes
        const output = "src\\libs\\a.ts(1,1): error TS2304: Cannot find name 'window'.";

        // When the output is parsed
        const {errorsByFile} = TypecheckBaseline.parseErrors(output);

        // Then the file key matches the forward-slash paths stored in the baseline
        expect([...errorsByFile.keys()]).toEqual(['src/libs/a.ts']);
    });
});

describe('TypecheckBaseline.separateMissingModuleErrors', () => {
    it('takes unresolved imports out of the errors a baseline can cover', () => {
        // Given a file with a known error and an import that doesn't resolve, and a file whose only error is an unresolved side-effect import
        const {errorsByFile} = TypecheckBaseline.parseErrors(
            [
                "src/a.ts(1,2): error TS2304: Cannot find name 'document'.",
                "src/a.ts(3,4): error TS2307: Cannot find module './onlyOnWeb' or its corresponding type declarations.",
                "src/b.ts(1,8): error TS2882: Cannot find module or type declarations for side-effect import of './polyfill'.",
            ].join('\n'),
        );

        // When the unresolved imports are separated
        const {baselineErrorsByFile, missingModuleErrors} = TypecheckBaseline.separateMissingModuleErrors(errorsByFile);

        // Then they are reported on their own and left out of the per-file errors, so no count written to the baseline can include them,
        // and a file with nothing else has no entry, so an update can't add a row for it
        expect(missingModuleErrors).toEqual([
            "src/a.ts(3,4): error TS2307: Cannot find module './onlyOnWeb' or its corresponding type declarations.",
            "src/b.ts(1,8): error TS2882: Cannot find module or type declarations for side-effect import of './polyfill'.",
        ]);
        expect(TypecheckBaseline.countErrors(baselineErrorsByFile)).toEqual(new Map([['src/a.ts', 1]]));
    });

    it('does not treat an error that only mentions the codes as an unresolved import', () => {
        // Given an ordinary error whose message happens to contain the text of a missing-module code
        const {errorsByFile} = TypecheckBaseline.parseErrors("src/a.ts(1,2): error TS2322: Type '\"error TS2307:\"' is not assignable to type 'number'.");

        // When the unresolved imports are separated
        const {baselineErrorsByFile, missingModuleErrors} = TypecheckBaseline.separateMissingModuleErrors(errorsByFile);

        // Then it stays a normal error, because only the code tsc reports for the error itself decides
        expect(missingModuleErrors).toEqual([]);
        expect(TypecheckBaseline.countErrors(baselineErrorsByFile)).toEqual(new Map([['src/a.ts', 1]]));
    });
});

describe('TypecheckBaseline.compareWithBaseline', () => {
    it('flags new files and higher counts, and reports lower counts and fixed files as improvements', () => {
        // Given a baseline and current counts where one file got worse, one is new, one improved and one is fully fixed
        const baseline = new Map([
            ['src/worse.ts', 1],
            ['src/better.ts', 3],
            ['src/fixed.ts', 2],
            ['src/same.ts', 4],
        ]);
        const counts = new Map([
            ['src/worse.ts', 2],
            ['src/new.ts', 1],
            ['src/better.ts', 1],
            ['src/same.ts', 4],
        ]);

        // When they are compared
        const {exceeded, improved} = TypecheckBaseline.compareWithBaseline(counts, baseline);

        // Then the new and worse files fail the check, and the improved and fixed files can be tightened
        expect(exceeded).toEqual([
            {file: 'src/new.ts', count: 1, allowed: 0},
            {file: 'src/worse.ts', count: 2, allowed: 1},
        ]);
        expect(improved).toEqual([
            {file: 'src/better.ts', count: 1, allowed: 3},
            {file: 'src/fixed.ts', count: 0, allowed: 2},
        ]);
    });
});

describe('TypecheckBaseline.parseUpdateScope', () => {
    it('reads nothing as no update', () => {
        // Given the variable unset or empty, as in a normal run
        // When it is read / Then no update is requested, so the baseline is only compared
        expect(TypecheckBaseline.parseUpdateScope(undefined)).toBeUndefined();
        expect(TypecheckBaseline.parseUpdateScope('')).toBeUndefined();
    });

    it('reads a list of files, normalized to the paths the baseline stores', () => {
        // Given files separated by commas and spaces, one with a leading "./" and one with Windows separators
        const value = './src/a.ts, src\\libs\\b.ts';

        // When it is read
        const scope = TypecheckBaseline.parseUpdateScope(value);

        // Then the update covers exactly those files, keyed like the baseline rows so they match
        expect(scope).toEqual(new Set(['src/a.ts', 'src/libs/b.ts']));
    });

    it('reads ALL in any case as every row', () => {
        // Given the explicit whole-file value
        // When it is read / Then every row is in scope, which is what a merge of main or a large rename needs
        expect(TypecheckBaseline.parseUpdateScope('ALL')).toBe(TypecheckBaseline.UPDATE_ALL);
        expect(TypecheckBaseline.parseUpdateScope('all')).toBe(TypecheckBaseline.UPDATE_ALL);
    });

    it('rejects a bare switch like 1', () => {
        // Given the value people type by habit to turn a flag on
        // When it is read / Then it throws and names both forms, so nobody rewrites every row without meaning to
        expect(() => TypecheckBaseline.parseUpdateScope('1')).toThrow('TYPECHECK_BASELINE_UPDATE=<path>[,<path>...]');
        expect(() => TypecheckBaseline.parseUpdateScope('true')).toThrow('TYPECHECK_BASELINE_UPDATE=ALL');
    });
});

describe('TypecheckBaseline.updateBaseline', () => {
    it('sets only the named rows, adding and removing rows as needed', () => {
        // Given a renamed file whose errors moved to a new path, a file that got worse, and both the old and new paths named
        const baseline = new Map([
            ['src/old.ts', 2],
            ['src/worse.ts', 1],
            ['src/same.ts', 4],
        ]);
        const counts = new Map([
            ['src/new.ts', 2],
            ['src/worse.ts', 3],
            ['src/same.ts', 4],
        ]);

        // When the baseline is updated for the two paths of the rename
        const update = TypecheckBaseline.updateBaseline(baseline, counts, new Set(['src/old.ts', 'src/new.ts']));

        // Then the old row is removed and the new one added, while the file that got worse keeps its row, so it still fails the comparison
        expect(update.baseline).toEqual(
            new Map([
                ['src/worse.ts', 1],
                ['src/same.ts', 4],
                ['src/new.ts', 2],
            ]),
        );
        expect(update.changed).toEqual([
            {file: 'src/new.ts', count: 2, allowed: 0},
            {file: 'src/old.ts', count: 0, allowed: 2},
        ]);
        expect(update.unknownFiles).toEqual([]);
        expect(TypecheckBaseline.compareWithBaseline(counts, update.baseline).exceeded).toEqual([{file: 'src/worse.ts', count: 3, allowed: 1}]);
    });

    it('reports a named file that has no errors and no row', () => {
        // Given a mistyped path next to a real one
        const baseline = new Map([['src/a.ts', 1]]);
        const counts = new Map([['src/a.ts', 2]]);

        // When the baseline is updated
        const update = TypecheckBaseline.updateBaseline(baseline, counts, new Set(['src/a.ts', 'src/typo.ts']));

        // Then the typo is reported, so the caller can stop instead of writing an update that silently skipped a file,
        // and the real file is still updated
        expect(update.baseline).toEqual(new Map([['src/a.ts', 2]]));
        expect(update.unknownFiles).toEqual(['src/typo.ts']);
    });

    it('rewrites every row for ALL', () => {
        // Given a baseline and counts where files got worse, got better, were fixed and are new
        const baseline = new Map([
            ['src/worse.ts', 1],
            ['src/better.ts', 3],
            ['src/fixed.ts', 2],
        ]);
        const counts = new Map([
            ['src/worse.ts', 2],
            ['src/better.ts', 1],
            ['src/new.ts', 1],
        ]);

        // When every row is updated
        const update = TypecheckBaseline.updateBaseline(baseline, counts, TypecheckBaseline.UPDATE_ALL);

        // Then the baseline equals the current counts, which is the whole-file form a merge of main relies on
        expect(update.baseline).toEqual(counts);
        expect(update.unknownFiles).toEqual([]);
    });
});

describe('TypecheckBaseline.tightenBaseline', () => {
    it('lowers counts and drops fixed files without raising or adding anything', () => {
        // Given a baseline and counts where one file improved, one is fixed, one got worse and one is new
        const baseline = new Map([
            ['src/better.ts', 3],
            ['src/fixed.ts', 2],
            ['src/worse.ts', 1],
        ]);
        const counts = new Map([
            ['src/better.ts', 1],
            ['src/worse.ts', 5],
            ['src/new.ts', 1],
        ]);

        // When the baseline is tightened, as CI does on main
        const tightened = TypecheckBaseline.tightenBaseline(baseline, counts);

        // Then only reductions are written, so tightening can never hide a new error
        expect(tightened).toEqual(
            new Map([
                ['src/better.ts', 1],
                ['src/worse.ts', 1],
            ]),
        );
    });
});

describe('TypecheckBaseline baseline file', () => {
    it('round-trips through serialize and parse, sorted by file, without zero counts', () => {
        // Given counts in no particular order, including a file with no errors
        const counts = new Map([
            ['src/b.ts', 2],
            ['src/a.ts', 1],
            ['src/c.ts', 0],
        ]);

        // When they are written and read back
        const text = TypecheckBaseline.serializeBaseline(counts);
        const parsed = TypecheckBaseline.parseBaseline(text);

        // Then rows are sorted so the file diffs cleanly, files without errors are left out, and the header documents the file
        expect(text.startsWith('# Known errors per file')).toBe(true);
        expect(text.indexOf('"src/a.ts"')).toBeLessThan(text.indexOf('"src/b.ts"'));
        expect(parsed).toEqual(
            new Map([
                ['src/a.ts', 1],
                ['src/b.ts', 2],
            ]),
        );
    });

    it('rejects a row without a positive integer count', () => {
        // Given a hand-edited row with a count of zero
        const text = '"src/a.ts"\t0\n';

        // When it is parsed / Then it throws, so a broken baseline can't quietly allow or block errors
        expect(() => TypecheckBaseline.parseBaseline(text)).toThrow('Invalid typecheck baseline row 1');
    });
});
