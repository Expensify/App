import {describe, expect, it} from 'bun:test';

import TypecheckBaseline from '../../scripts/utils/TypecheckBaseline';

describe('TypecheckBaseline', () => {
    describe('isFinishedRun', () => {
        it('accepts only the exit codes of a run that checked everything', () => {
            // Given the codes of a clean run and a run with errors, and the codes of a tsrs panic, SIGKILL and SIGTERM
            const finishedCodes = [0, 1, 2];
            const stoppedCodes = [5, 137, 143];

            // When each is checked
            const readFinished = finishedCodes.map((code) => TypecheckBaseline.isFinishedRun(code));
            const readStopped = stoppedCodes.map((code) => TypecheckBaseline.isFinishedRun(code));

            // Then a crashed or killed run is rejected even when it printed errors, because its partial output would make files look fixed
            expect(readFinished).toEqual([true, true, true]);
            expect(readStopped).toEqual([false, false, false]);
        });
    });

    describe('parseErrors', () => {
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

    describe('separateMissingModuleErrors', () => {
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

    describe('compareWithBaseline', () => {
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

    describe('parseUpdateScope', () => {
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

    describe('updateBaseline', () => {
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

    describe('tightenBaseline', () => {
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

    describe('baseline file', () => {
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

        it('rejects a merge conflict marker with the line it is on', () => {
            // Given a baseline left with conflict markers after a merge
            const text = ['"src/a.ts"\t1', '<<<<<<< HEAD', '"src/b.ts"\t2', '=======', '"src/b.ts"\t3', '>>>>>>> origin/main', ''].join('\n');

            // When it is parsed / Then it throws an error naming the first marker's line, which `npm run typecheck` prints next to how to restore the file
            expect(() => TypecheckBaseline.parseBaseline(text)).toThrow('Invalid JSON in column 1 at line 2');
        });
    });

    describe('parseRecordIncreases', () => {
        it('is on only for 1 or true', () => {
            // Given the values the variable can be set to, including the ones that mean "off"
            const onValues = ['1', 'true', 'TRUE', ' true '];
            const offValues = [undefined, '', '0', 'false', 'no', 'yes'];

            // When each is read
            const readOn = onValues.map((value) => TypecheckBaseline.parseRecordIncreases(value));
            const readOff = offValues.map((value) => TypecheckBaseline.parseRecordIncreases(value));

            // Then only 1 and true turn recording on, so `=0` or `=false` can't make a pull request record its own new errors
            expect(readOn).toEqual([true, true, true, true]);
            expect(readOff).toEqual([false, false, false, false, false, false]);
        });
    });

    describe('planBaselineRun', () => {
        const baseline = new Map([
            ['src/a.ts', 2],
            ['src/b.ts', 3],
        ]);
        const defaults = {
            baseline,
            updateScope: undefined,
            shouldRecordIncreases: false,
            isCI: false,
            hasMissingModuleErrors: false,
            fileExists: () => true,
        };

        it('fails a pull request with a higher count and writes nothing', () => {
            // Given a file with one more error than its row, in a pull request run in CI
            const counts = new Map([
                ['src/a.ts', 3],
                ['src/b.ts', 3],
            ]);

            // When the run is planned
            const run = TypecheckBaseline.planBaselineRun({...defaults, counts, isCI: true});

            // Then it fails on that file, and the baseline is left alone so the new error isn't absorbed
            expect(run.passed).toBe(false);
            expect(run.exceeded).toEqual([{file: 'src/a.ts', count: 3, allowed: 2}]);
            expect(run.baselineToWrite).toBeUndefined();
        });

        it('passes a lower count and writes it only in CI', () => {
            // Given a file with one error fewer than its row
            const counts = new Map([
                ['src/a.ts', 1],
                ['src/b.ts', 3],
            ]);

            // When the run is planned locally and in CI
            const localRun = TypecheckBaseline.planBaselineRun({...defaults, counts});
            const ciRun = TypecheckBaseline.planBaselineRun({...defaults, counts, isCI: true});

            // Then both pass, the local run keeps the worktree clean, and the CI run lowers the row so `main` can commit it
            expect(localRun.passed).toBe(true);
            expect(localRun.baselineToWrite).toBeUndefined();
            expect(ciRun.passed).toBe(true);
            expect(ciRun.isTightened).toBe(true);
            expect(ciRun.baselineToWrite).toEqual(
                new Map([
                    ['src/a.ts', 1],
                    ['src/b.ts', 3],
                ]),
            );
        });

        it('records a higher count and passes when recording increases', () => {
            // Given a file with more errors than its row and a new file with errors, in the run on main
            const counts = new Map([
                ['src/a.ts', 4],
                ['src/b.ts', 3],
                ['src/c.ts', 1],
            ]);

            // When the run is planned with recording on
            const run = TypecheckBaseline.planBaselineRun({...defaults, counts, shouldRecordIncreases: true, isCI: true});

            // Then it passes and writes the higher counts, so a stale pull request can't stop deploys
            expect(run.passed).toBe(true);
            expect(run.exceeded).toEqual([]);
            expect(run.recorded).toEqual([
                {file: 'src/a.ts', count: 4, allowed: 2},
                {file: 'src/c.ts', count: 1, allowed: 0},
            ]);
            expect(run.baselineToWrite).toEqual(
                new Map([
                    ['src/a.ts', 4],
                    ['src/b.ts', 3],
                    ['src/c.ts', 1],
                ]),
            );
        });

        it('writes only the named rows in a scoped update', () => {
            // Given a renamed file whose errors moved to a new path, and an unrelated file with a new error
            const counts = new Map([
                ['src/b.ts', 4],
                ['src/a.web.ts', 2],
            ]);

            // When the update names the old and new paths of the renamed file
            const run = TypecheckBaseline.planBaselineRun({...defaults, counts, updateScope: new Set(['src/a.ts', 'src/a.web.ts'])});

            // Then only those rows change, and the unrelated file still fails against its row
            expect(run.baselineToWrite).toEqual(
                new Map([
                    ['src/b.ts', 3],
                    ['src/a.web.ts', 2],
                ]),
            );
            expect(run.passed).toBe(false);
            expect(run.exceeded).toEqual([{file: 'src/b.ts', count: 4, allowed: 3}]);
        });

        it('rewrites every row for ALL', () => {
            // Given counts that went up in one file, down in another, and appeared in a third
            const counts = new Map([
                ['src/a.ts', 5],
                ['src/b.ts', 1],
                ['src/c.ts', 2],
            ]);

            // When the update covers every row
            const run = TypecheckBaseline.planBaselineRun({...defaults, counts, updateScope: TypecheckBaseline.UPDATE_ALL});

            // Then the baseline is the current counts and nothing fails, as after merging main into a long-lived branch
            expect(run.passed).toBe(true);
            expect(run.baselineToWrite).toEqual(counts);
        });

        it('writes nothing when an update names a file that does not exist', () => {
            // Given an update naming a path with a typo, which has no errors and no row
            const counts = new Map(baseline);

            // When the run is planned
            const run = TypecheckBaseline.planBaselineRun({...defaults, counts, updateScope: new Set(['src/typo.ts']), fileExists: () => false});

            // Then it fails and names the file, so the typo doesn't look like a successful update
            expect(run.passed).toBe(false);
            expect(run.missingFiles).toEqual(['src/typo.ts']);
            expect(run.baselineToWrite).toBeUndefined();
        });

        it('fails on unresolved imports in every mode and writes nothing', () => {
            // Given a run with an unresolved import, one file over its row and one under it
            const counts = new Map([
                ['src/a.ts', 3],
                ['src/b.ts', 1],
            ]);
            const modes = [
                {name: 'pull request', options: {}},
                {name: 'CI', options: {isCI: true}},
                {name: 'record increases', options: {shouldRecordIncreases: true, isCI: true}},
                {name: 'scoped update', options: {updateScope: new Set(['src/a.ts'])}},
                {name: 'update ALL', options: {updateScope: TypecheckBaseline.UPDATE_ALL}},
            ];

            // When the run is planned in each mode
            const runs = modes.map(({name, options}) => ({name, run: TypecheckBaseline.planBaselineRun({...defaults, ...options, counts, hasMissingModuleErrors: true})}));

            // Then every mode fails and writes nothing, because the unresolved import types its symbols as `any` and the counts can be too low
            for (const {name, run} of runs) {
                expect({name, passed: run.passed, baselineToWrite: run.baselineToWrite}).toEqual({name, passed: false, baselineToWrite: undefined});
            }
            // And the modes that asked for a write say it was blocked, while a local pull request run has nothing to block
            expect(runs.map(({name, run}) => [name, run.isWriteBlocked])).toEqual([
                ['pull request', false],
                ['CI', true],
                ['record increases', true],
                ['scoped update', true],
                ['update ALL', true],
            ]);
        });
    });
});
