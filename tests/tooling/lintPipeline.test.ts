import {describe, expect, it, setDefaultTimeout} from 'bun:test';

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type {OxlintConfig, OxlintDiagnostic} from '../../scripts/lint/oxlint/OxlintLinter';
import type {LintMessage, LinterResult} from '../../scripts/lint/types';

import oxlintCodeToESLintRuleID from '../../config/oxlint/ruleNames.mjs';
import JSONFormatter from '../../scripts/lint/formatters/JSONFormatter';
import StylishFormatter from '../../scripts/lint/formatters/StylishFormatter';
import Linter from '../../scripts/lint/Linter';
import Pipeline from '../../scripts/lint/LintPipeline';
import {
    defaultShardCount,
    deriveLegConfigs,
    isTransientFailure,
    jsPluginName,
    loadOxlintConfig,
    mergeShardResults,
    normalizeOxlintDiagnostics,
    parseOxlintStdout,
    producedNoJSON,
    resolveShardCount,
    shardFiles,
} from '../../scripts/lint/oxlint/OxlintLinter';
import {filterReactCompilerMessages, shouldPersistCompilerCache} from '../../scripts/lint/processors/ReactCompilerFilter';
import Seatbelt, {SEATBELT_TSV_RELATIVE, parseSeatbeltTSV, resolveSeatbeltOptions} from '../../scripts/lint/processors/Seatbelt';
import {NO_DEPRECATED_RULE_ID, stratifyMessages, stratifyNoDeprecated} from '../../scripts/lint/processors/StratifyNoDeprecated';
import {LINT_SEVERITY} from '../../scripts/lint/types';

// The first import of oxlint.config.mts loads the full eslint config. On a busy CI machine that import can take longer than Bun's 5 second default.
setDefaultTimeout(30000);

function makeMessage(overrides: Partial<LintMessage> = {}): LintMessage {
    return {
        filePath: '/tmp/src/file.ts',
        ruleID: 'no-console',
        severity: LINT_SEVERITY.ERROR,
        message: 'x',
        line: 1,
        column: 1,
        ...overrides,
    };
}

class StubLinter extends Linter {
    readonly name = 'stub';

    constructor(private readonly result: LinterResult) {
        super();
    }

    run(): Promise<LinterResult> {
        return Promise.resolve(this.result);
    }
}

describe('resolveSeatbeltOptions', () => {
    const root = '/repo';

    it('defaults readOnly on when CI is unset', () => {
        const options = resolveSeatbeltOptions(root, {});
        expect(options.readOnly).toBe(true);
        expect(options.frozen).toBe(false);
        expect(options.disable).toBe(false);
    });

    it('defaults readOnly off in CI', () => {
        expect(resolveSeatbeltOptions(root, {CI: 'true'}).readOnly).toBe(false);
    });

    it('lets SEATBELT_INCREASE force writes even locally', () => {
        const options = resolveSeatbeltOptions(root, {
            SEATBELT_INCREASE: 'no-console',
        });
        expect(options.readOnly).toBe(false);
        expect(options.allowIncreaseRules).toEqual(new Set(['no-console']));
    });

    it('lets SEATBELT_INCREASE override SEATBELT_READ_ONLY', () => {
        const options = resolveSeatbeltOptions(root, {
            SEATBELT_INCREASE: 'no-console',
            SEATBELT_READ_ONLY: '1',
        });
        expect(options.readOnly).toBe(false);
        expect(options.allowIncreaseRules).toEqual(new Set(['no-console']));
    });

    it('points at the committed oxlint baseline', () => {
        // Given a project root and no seatbelt env vars
        // When the options are resolved
        // Then the seatbelt file is the committed TSV under that root, so CI and local runs ratchet the same baseline
        expect(resolveSeatbeltOptions(root, {}).seatbeltFile).toBe(`${root}/${SEATBELT_TSV_RELATIVE}`);
    });

    it('parses SEATBELT_INCREASE=ALL', () => {
        expect(resolveSeatbeltOptions(root, {SEATBELT_INCREASE: 'ALL'}).allowIncreaseRules).toBe('all');
    });

    it('treats 0/false/no as false for boolean env vars', () => {
        expect(resolveSeatbeltOptions(root, {SEATBELT_DISABLE: '0'}).disable).toBe(false);
        expect(resolveSeatbeltOptions(root, {SEATBELT_DISABLE: 'false'}).disable).toBe(false);
        expect(resolveSeatbeltOptions(root, {SEATBELT_FROZEN: '1'}).frozen).toBe(true);
    });
});

describe('filterReactCompilerMessages', () => {
    it('enforces manual memoization only when the compiler memoizes the file', async () => {
        // Given a diagnostic that depends on automatic memoization being available.
        const messages = [makeMessage({ruleID: 'rulesdir/no-manual-memoization'})];

        // When the compiler memoizes the file, or does not.
        const compiled = await filterReactCompilerMessages(messages, '/tmp', () => true);
        const skipped = await filterReactCompilerMessages(messages, '/tmp', () => false);

        // Then manual memoization is forbidden only in the compiled file.
        expect(compiled).toEqual(messages);
        expect(skipped).toEqual([]);
    });

    it('does not forbid manual memoization when compilation cannot be checked', async () => {
        // Given a file whose compiler analysis cannot complete.
        const messages = [makeMessage({ruleID: 'rulesdir/no-manual-memoization'})];

        // When analysis fails or the source cannot be read.
        const crashed = await filterReactCompilerMessages(messages, '/tmp', () => {
            throw new Error('compiler unavailable');
        });
        const unreadable = await filterReactCompilerMessages(messages, '/tmp');

        // Then conservatively allow the existing manual memoization.
        expect(crashed).toEqual([]);
        expect(unreadable).toEqual([]);
    });

    it('does not enforce the compiler-only rule in tests', async () => {
        // Given test code, which is excluded from React Compiler.
        const messages = [makeMessage({filePath: '/tmp/tests/file.tsx', ruleID: 'rulesdir/no-manual-memoization'})];

        // When filtering diagnostics, even with a successful compiler stub.
        const result = await filterReactCompilerMessages(messages, '/tmp', () => true);

        // Then no compiler-only restriction applies.
        expect(result).toEqual([]);
    });

    it('skips the compiler for files with no suppressible message', async () => {
        let called = 0;
        const messages = [makeMessage({ruleID: 'no-console'})];
        const result = await filterReactCompilerMessages(messages, '/tmp', () => {
            called++;
            return true;
        });
        expect(called).toBe(0);
        expect(result).toEqual(messages);
    });

    it('drops suppressible messages when the compiler memoizes the file', async () => {
        // Given two reports that ask for manual memoization, one of them exhaustive-deps for a dependency that changes every render
        const messages = [
            makeMessage({ruleID: 'react/jsx-no-constructed-context-values'}),
            makeMessage({
                ruleID: 'react-hooks/exhaustive-deps',
                message: 'React hook useEffect depends on `onChange`, which changes every render\nTry memoizing this variable with `useRef` or `useCallback`.',
            }),
            makeMessage({ruleID: 'no-console'}),
        ];

        // When React Compiler memoizes the file
        const result = await filterReactCompilerMessages(messages, '/tmp', () => true);

        // Then only no-console is left, since manual memoization is banned in memoized files
        expect(result.map((message) => message.ruleID)).toEqual(['no-console']);
    });

    it('keeps suppressible messages when either compiler skips memoization', async () => {
        const messages = [makeMessage({ruleID: 'react/jsx-no-constructed-context-values'})];
        const result = await filterReactCompilerMessages(messages, '/tmp', () => false);
        expect(result).toEqual(messages);
    });

    it('does not suppress genuine exhaustive-deps missing-deps warnings', async () => {
        // Given an exhaustive-deps report for a missing dependency, whose fix still applies when React Compiler memoizes the file
        const messages = [
            makeMessage({
                ruleID: 'react-hooks/exhaustive-deps',
                message: "React Hook useEffect has a missing dependency: 'foo'\nEither include it or remove the dependency array.",
            }),
        ];

        // When React Compiler memoizes the file
        const result = await filterReactCompilerMessages(messages, '/tmp', () => true);

        // Then the report is kept
        expect(result).toEqual(messages);
    });

    it('keeps suppressible messages when a compiler check throws', async () => {
        const messages = [makeMessage({ruleID: 'react/jsx-no-constructed-context-values'})];
        const result = await filterReactCompilerMessages(messages, '/tmp', () => {
            throw new Error('compiler boom');
        });
        expect(result).toEqual(messages);
    });

    it('keeps suppressible messages when the source file cannot be read', async () => {
        const messages = [
            makeMessage({
                filePath: '/tmp/does-not-exist.tsx',
                ruleID: 'react/jsx-no-constructed-context-values',
            }),
        ];
        const result = await filterReactCompilerMessages(messages, '/tmp');
        expect(result).toEqual(messages);
    });

    it('does not persist fallback compiler failures to cache', () => {
        expect(shouldPersistCompilerCache({filename: 'a.tsx', memoized: false, cacheable: false})).toBe(false);
        expect(shouldPersistCompilerCache({filename: 'a.tsx', memoized: false, cacheable: true})).toBe(true);
        expect(shouldPersistCompilerCache({filename: 'a.tsx', memoized: true, cacheable: true})).toBe(true);
        expect(shouldPersistCompilerCache(undefined)).toBe(false);
    });

    it('passes unsaved editor text to a custom compiler check', async () => {
        // Given a file with a compiler-dependent message and unsaved text in the editor
        const messages = [makeMessage({ruleID: 'rulesdir/no-manual-memoization'})];
        const sources = new Map([['/tmp/src/file.ts', 'const unsaved = useMemo(() => 1, []);\n']]);
        const checkedSources: string[] = [];

        // When the filter runs with that text, and again without it
        await filterReactCompilerMessages(
            messages,
            '/tmp',
            (source) => {
                checkedSources.push(source);
                return true;
            },
            1,
            sources,
        );
        await filterReactCompilerMessages(messages, '/tmp', (source) => {
            checkedSources.push(source);
            return true;
        });

        // Then the editor wrapper's check compiles what is on screen, and callers without sources still get an empty string
        expect(checkedSources).toEqual(['const unsaved = useMemo(() => 1, []);\n', '']);
    });
});

describe('stratifyMessages', () => {
    it('rewrites no-deprecated using the source expression at the lint location', () => {
        const source = 'const x = StyleSheet.absoluteFillObject;\n';
        const messages = [
            makeMessage({
                ruleID: '@typescript-eslint/no-deprecated',
                message: '`absoluteFillObject` is deprecated.',
                line: 1,
                column: 11,
            }),
        ];
        const result = stratifyMessages(messages, source);
        expect(result.at(0)?.ruleID).toBe('@typescript-eslint/no-deprecated/StyleSheet.absoluteFillObject');
    });

    it('falls back to the backtick symbol in the message when there is no source', () => {
        const messages = [
            makeMessage({
                ruleID: '@typescript-eslint/no-deprecated',
                message: '`Foo.bar` is deprecated.',
            }),
        ];
        expect(stratifyMessages(messages, null).at(0)?.ruleID).toBe('@typescript-eslint/no-deprecated/Foo.bar');
    });

    it('leaves other rules alone', () => {
        const messages = [makeMessage({ruleID: 'no-console'})];
        expect(stratifyMessages(messages, 'console.log(1)\n')).toEqual(messages);
    });

    it('drops findings on object literal keys, which set a deprecated property instead of reading it', () => {
        // Given findings on an object literal key and on two reads of the same property
        const source = ['const action = {originalMessage: {}};', 'const read = action.originalMessage;', 'const {originalMessage} = action;', ''].join('\n');
        const finding = (line: number, column: number) => makeMessage({ruleID: NO_DEPRECATED_RULE_ID, message: '`originalMessage` is deprecated.', line, column});
        const messages = [finding(1, 17), finding(2, 21), finding(3, 8)];

        // When the processor runs
        const result = stratifyMessages(messages, source);

        // Then only the reads are left, since the key sets the property instead of reading it
        expect(result.map((message) => [message.line, message.ruleID])).toEqual([
            [2, `${NO_DEPRECATED_RULE_ID}/action.originalMessage`],
            [3, `${NO_DEPRECATED_RULE_ID}/originalMessage`],
        ]);
    });

    it('keeps findings on computed keys and JSX props', () => {
        // Given a deprecated value used as a computed key and a deprecated JSX prop
        const source = ['const map = {[LEGACY_KEY]: 1};', 'const el = <Text fontSize={12} />;', ''].join('\n');
        const messages = [
            makeMessage({ruleID: NO_DEPRECATED_RULE_ID, message: '`LEGACY_KEY` is deprecated.', line: 1, column: 15}),
            makeMessage({ruleID: NO_DEPRECATED_RULE_ID, message: '`fontSize` is deprecated.', line: 2, column: 18}),
        ];

        // When the processor runs
        const result = stratifyMessages(messages, source);

        // Then both are kept, since a computed key reads the deprecated value and a JSX prop isn't an object literal key
        expect(result.map((message) => message.ruleID)).toEqual([`${NO_DEPRECATED_RULE_ID}/LEGACY_KEY`, `${NO_DEPRECATED_RULE_ID}/fontSize`]);
    });

    it('keeps a read when non-ASCII text shifts its column onto a later object key', () => {
        // Given a read of `dep` after Japanese text, whose CLI column counts UTF-8 bytes and so lands on the `dep` key
        const source = ["const c = [String('日本語'), dep, {dep: 1}];", ''].join('\n');
        const messages = [makeMessage({ruleID: NO_DEPRECATED_RULE_ID, message: '`dep` is deprecated.', line: 1, column: 33})];

        // When the processor runs
        const result = stratifyMessages(messages, source);

        // Then the finding is kept, since after non-ASCII text the column can't tell a read from a key
        expect(result.map((message) => message.line)).toEqual([1]);
    });

    it('keeps shorthand keys that read default or namespace imports and other deprecated declaration forms', () => {
        // Given shorthand reads of default and namespace imports, and of names declared deprecated in forms other than a plain const or function
        const lines = [
            "import def, * as legacyNs from './a';",
            'const /** @deprecated */ inner = 1;',
            '/** @deprecated */ declare function declared(): number;',
            '/** @deprecated */ namespace Legacy {}',
            '/** @deprecated */ enum OldEnum {}',
            '/** @deprecated */ export default class OldClass {',
            '    constructor(/** @deprecated */ private prop: number, /** @deprecated */ ...rest: number[]) {',
            '        const o = {def, legacyNs, inner, declared, Legacy, OldEnum, OldClass, prop, rest};',
            '    }',
            '}',
            '',
        ];
        const names = ['def', 'legacyNs', 'inner', 'declared', 'Legacy', 'OldEnum', 'OldClass', 'prop', 'rest'];
        const messages = names.map((name) => makeMessage({ruleID: NO_DEPRECATED_RULE_ID, message: `\`${name}\` is deprecated.`, line: 8, column: lines[7].indexOf(name) + 1}));

        // When the processor runs
        const result = stratifyMessages(messages, lines.join('\n'));

        // Then all are kept, since each shorthand reads a value that may be deprecated
        expect(result.map((message) => message.ruleID)).toEqual(names.map((name) => `${NO_DEPRECATED_RULE_ID}/${name}`));
    });

    it('keeps shorthand keys that read an import or a deprecated declaration but drops one that reads a plain local', () => {
        // Given shorthand keys that read an import, a deprecated local, a deprecated export and a plain local
        const source = [
            "import {dep} from './a';",
            '/** @deprecated */',
            'const localDep = 1;',
            '/** @deprecated use newFn */',
            'export function oldFn() {}',
            'const originalMessage = {};',
            'const o = {dep, localDep, oldFn, originalMessage};',
            '',
        ].join('\n');
        const finding = (name: string, column: number) => makeMessage({ruleID: NO_DEPRECATED_RULE_ID, message: `\`${name}\` is deprecated.`, line: 7, column});
        const messages = [finding('dep', 12), finding('localDep', 17), finding('oldFn', 27), finding('originalMessage', 34)];

        // When the processor runs
        const result = stratifyMessages(messages, source);

        // Then only `originalMessage` is dropped, since its value can't be deprecated and the finding is about the key
        expect(result.map((message) => message.ruleID)).toEqual([`${NO_DEPRECATED_RULE_ID}/dep`, `${NO_DEPRECATED_RULE_ID}/localDep`, `${NO_DEPRECATED_RULE_ID}/oldFn`]);
    });

    it('keeps a shorthand key that reads an import in a file without any @deprecated JSDoc', () => {
        // Given a file whose only possibly deprecated name is an import, with no @deprecated JSDoc at all
        const source = ["import {dep} from './a';", 'const local = 1;', 'const o = {dep, local};', ''].join('\n');
        const messages = [
            makeMessage({ruleID: NO_DEPRECATED_RULE_ID, message: '`dep` is deprecated.', line: 3, column: 12}),
            makeMessage({ruleID: NO_DEPRECATED_RULE_ID, message: '`local` is deprecated.', line: 3, column: 17}),
        ];

        // When the processor runs
        const result = stratifyMessages(messages, source);

        // Then the import is kept and the plain local is dropped
        expect(result.map((message) => message.ruleID)).toEqual([`${NO_DEPRECATED_RULE_ID}/dep`]);
    });

    it('keeps a shorthand key that reads a deprecated parameter but ignores a line comment', () => {
        // Given a deprecated parameter, and a local marked by a line comment, which TypeScript doesn't read as JSDoc
        const source = ['function f(/** @deprecated */ oldParam = 1) {', '    // @deprecated', '    const originalMessage = {};', '    return {oldParam, originalMessage};', '}', ''].join(
            '\n',
        );
        const finding = (name: string, column: number) => makeMessage({ruleID: NO_DEPRECATED_RULE_ID, message: `\`${name}\` is deprecated.`, line: 4, column});
        const messages = [finding('oldParam', 13), finding('originalMessage', 23)];

        // When the processor runs
        const result = stratifyMessages(messages, source);

        // Then only the parameter is kept, since a line comment doesn't mark `originalMessage` as deprecated
        expect(result.map((message) => message.ruleID)).toEqual([`${NO_DEPRECATED_RULE_ID}/oldParam`]);
    });

    it('keeps a shorthand key that reads an undeclared global but drops parameters, destructured names and catch bindings', () => {
        // Given shorthand reads of the deprecated globals `escape` and `unescape`, which the file never declares (the second next to
        // a bare read that must not count as a declaration), and shorthand keys that read names the file does declare
        const source = [
            'const o = {escape};',
            'function f(value: number, {name}: {name: string}, [first]: number[]) {',
            '    return {value, name, first};',
            '}',
            'try {} catch (event) { void {event}; }',
            'const p = unescape && {unescape};',
            '',
        ].join('\n');
        const finding = (name: string, line: number, column: number) => makeMessage({ruleID: NO_DEPRECATED_RULE_ID, message: `\`${name}\` is deprecated.`, line, column});
        const messages = [finding('escape', 1, 12), finding('value', 3, 13), finding('name', 3, 20), finding('first', 3, 26), finding('event', 5, 30), finding('unescape', 6, 24)];

        // When the processor runs
        const result = stratifyMessages(messages, source);

        // Then only the globals are kept, since they read deprecated values; the other keys read local names and only set properties
        expect(result.map((message) => message.ruleID)).toEqual([`${NO_DEPRECATED_RULE_ID}/escape`, `${NO_DEPRECATED_RULE_ID}/unescape`]);
    });
});

describe('stratifyNoDeprecated', () => {
    it('reads unsaved editor text instead of the file on disk', async () => {
        // Given a saved file that uses one deprecated API, and unsaved text that uses another at the same spot
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'stratify-'));
        const filePath = path.join(directory, 'file.ts');
        fs.writeFileSync(filePath, 'const x = LegacySheet.absoluteFillObject;\n');
        const messages = [
            makeMessage({
                filePath,
                ruleID: NO_DEPRECATED_RULE_ID,
                message: '`absoluteFillObject` is deprecated.',
                line: 1,
                column: 11,
            }),
        ];

        try {
            // When the processor runs with the unsaved text, and again without it
            const unsaved = await stratifyNoDeprecated(messages, new Map([[filePath, 'const x = StyleSheet.absoluteFillObject;\n']]));
            const saved = await stratifyNoDeprecated(messages);

            // Then the editor gets the API it shows, while `npm run lint` still reads the file
            expect(unsaved.at(0)?.ruleID).toBe(`${NO_DEPRECATED_RULE_ID}/StyleSheet.absoluteFillObject`);
            expect(saved.at(0)?.ruleID).toBe(`${NO_DEPRECATED_RULE_ID}/LegacySheet.absoluteFillObject`);
        } finally {
            fs.rmSync(directory, {recursive: true, force: true});
        }
    });
});

function oxlintDiagnostic(overrides: Partial<OxlintDiagnostic> = {}): OxlintDiagnostic {
    return {
        message: 'nope',
        code: 'eslint(no-console)',
        severity: 'error',
        filename: 'src/a.ts',
        labels: [{span: {offset: 42, length: 7, line: 3, column: 4}}],
        ...overrides,
    };
}

function oxlintStdout(diagnostics: OxlintDiagnostic[], numberOfFiles = 1, prefix = ''): string {
    return `${prefix}{ "diagnostics": ${JSON.stringify(diagnostics)},\n  "number_of_files": ${numberOfFiles},\n  "number_of_rules": 475\n}\n`;
}

describe('normalizeOxlintDiagnostics', () => {
    it('maps every plugin prefix the repo produces to its ESLint rule id', () => {
        const expected: Array<[string, string]> = [
            ['typescript(no-unsafe-type-assertion)', '@typescript-eslint/no-unsafe-type-assertion'],
            ['import(no-cycle)', 'import/no-cycle'],
            ['react(set-state-in-effect)', 'react-hooks/set-state-in-effect'],
            ['core(no-restricted-syntax)', 'no-restricted-syntax'],
            ['rulesdir(no-onyx-connect)', 'rulesdir/no-onyx-connect'],
            ['unicorn(prefer-at)', 'unicorn/prefer-at'],
            ['eslint(no-restricted-imports)', 'no-restricted-imports'],
            ['react(jsx-key)', 'react/jsx-key'],
            ['hosted(naming-convention)', '@typescript-eslint/naming-convention'],
            ['core(no-new-object)', 'no-new-object'],
            ['react-hooks(rules-of-hooks)', 'react-hooks/rules-of-hooks'],
        ];
        const diagnostics = expected.map(([code]) => oxlintDiagnostic({code}));
        const [file] = normalizeOxlintDiagnostics(diagnostics, '/repo', ['src/a.ts']);
        expect(file.messages.map((message) => message.ruleID)).toEqual(expected.map(([, ruleID]) => ruleID));
    });

    it('resolves oxlint cwd-relative paths against the project root', () => {
        const [file] = normalizeOxlintDiagnostics([oxlintDiagnostic()], '/repo', ['src/a.ts']);
        expect(file.filePath).toBe('/repo/src/a.ts');
        expect(file.messages.at(0)?.filePath).toBe('/repo/src/a.ts');
    });

    it('keeps the linted files that produced no diagnostic, so the seatbelt can ratchet down', () => {
        const files = normalizeOxlintDiagnostics([oxlintDiagnostic()], '/repo', ['src/a.ts', 'src/clean.ts']);
        expect(files.map((file) => file.filePath)).toEqual(['/repo/src/a.ts', '/repo/src/clean.ts']);
        expect(files.at(1)?.messages).toEqual([]);
    });

    it('passes 1-based line and column through, and defaults a label-less diagnostic to 0', () => {
        const [file] = normalizeOxlintDiagnostics([oxlintDiagnostic(), oxlintDiagnostic({labels: []})], '/repo', ['src/a.ts']);
        expect(file.messages.at(0)).toMatchObject({line: 3, column: 4});
        expect(file.messages.at(1)).toMatchObject({line: 0, column: 0});
    });

    it('folds help and note into the message, which is the only text field downstream reads', () => {
        const diagnostic = oxlintDiagnostic({
            message: 'Dependency cycle detected',
            help: 'Refactor to remove the cycle.',
            note: 'These paths form a cycle:\nA -> B -> A',
        });
        const [file] = normalizeOxlintDiagnostics([diagnostic], '/repo', ['src/a.ts']);
        expect(file.messages.at(0)?.message).toBe('Dependency cycle detected\nRefactor to remove the cycle.\nThese paths form a cycle:\nA -> B -> A');
    });

    it('demotes oxlint warning and advice severities, and treats everything else as an error', () => {
        const diagnostics = [oxlintDiagnostic({severity: 'warning'}), oxlintDiagnostic({severity: 'advice'}), oxlintDiagnostic({severity: 'error'})];
        const [file] = normalizeOxlintDiagnostics(diagnostics, '/repo', ['src/a.ts']);
        expect(file.messages.map((message) => message.severity)).toEqual([LINT_SEVERITY.WARNING, LINT_SEVERITY.WARNING, LINT_SEVERITY.ERROR]);
    });

    it('throws on a hosted rule with no known ESLint origin rather than emitting an unmatchable id', () => {
        expect(() => normalizeOxlintDiagnostics([oxlintDiagnostic({code: 'hosted(not-a-hosted-rule)'})], '/repo', ['src/a.ts'])).toThrow(/not-a-hosted-rule/);
    });

    it('sets disableID to the oxlint name for hosted and core findings, and leaves it unset otherwise', () => {
        // Given hosted, core and native-plugin findings plus an unused-directive diagnostic
        const diagnostics = [
            oxlintDiagnostic({code: 'hosted(naming-convention)'}),
            oxlintDiagnostic({code: 'core(no-restricted-syntax)'}),
            oxlintDiagnostic(),
            oxlintDiagnostic({code: undefined, message: 'Unused eslint-disable directive (no problems were reported).'}),
        ];

        // When the diagnostics normalize
        const [file] = normalizeOxlintDiagnostics(diagnostics, '/repo', ['src/a.ts']);

        // Then only hosted and core findings carry the comment name, since an ESLint ID in a comment for those rules
        // is reported as unused
        expect(file.messages.map((message) => message.disableID)).toEqual(['hosted/naming-convention', 'core/no-restricted-syntax', undefined, undefined]);
        expect(file.messages[2]).not.toHaveProperty('disableID');
        expect(file.messages[3]).not.toHaveProperty('disableID');
    });
});

describe('parseOxlintStdout', () => {
    it('parses the report even when oxlint prints a warning to stdout ahead of it', () => {
        const parsed = parseOxlintStdout(oxlintStdout([oxlintDiagnostic()], 1, 'No files found to lint. Please check your paths and ignore patterns.\n'), '', 1, '/repo', ['src/a.ts']);
        expect(parsed.exitCode).toBe(1);
        expect(parsed.files.at(0)?.messages.at(0)?.ruleID).toBe('no-console');
    });

    it('treats a config that failed to parse as fatal, even though oxlint exits 1', () => {
        const configError = "Failed to parse oxlint configuration file.\n\n  x Rule 'nope' not found in plugin 'eslint'\n";
        const parsed = parseOxlintStdout(configError, '', 1, '/repo', ['src/a.ts']);
        expect(parsed.exitCode).toBe(2);
        expect(parsed.files).toEqual([]);
        expect(parsed.stderr).toContain('Failed to parse Oxlint JSON output');
    });

    it('treats a crashing JS plugin as fatal, not a finding', () => {
        // Given the codeless, label-less diagnostic oxlint emits when a JS plugin rule throws
        const crash = oxlintDiagnostic({code: undefined, labels: [], message: 'Error running JS plugin.\nFile path: /repo/src/a.ts\nError: plugin blew up'});

        // When the report is parsed
        const parsed = parseOxlintStdout(oxlintStdout([crash]), '', 1, '/repo', ['src/a.ts']);

        // Then the run is fatal, because the crashed rule checked nothing in that file
        expect(parsed.exitCode).toBe(2);
        expect(parsed.files).toEqual([]);
        expect(parsed.stderr).toContain('JS plugin crash');
        expect(parsed.stderr).toContain('plugin blew up');
    });

    it('treats a codeless diagnostic with no location as a crash even if oxlint rewords the message', () => {
        // Given a crash whose message no longer starts with today's wording; every oxc parse error carries a label
        const crash = oxlintDiagnostic({code: undefined, labels: [], message: 'JS plugin failed: plugin blew up'});

        // When the report is parsed
        const parsed = parseOxlintStdout(oxlintStdout([crash]), '', 1, '/repo', ['src/a.ts']);

        // Then it is still fatal rather than a "Parsing error" at 0:0
        expect(parsed.exitCode).toBe(2);
        expect(parsed.files).toEqual([]);
        expect(parsed.stderr).toContain('plugin blew up');
    });

    it('reports a parse error like ESLint does and keeps the other findings', () => {
        // Given oxlint's codeless parse error in one file and a normal finding in another
        const parseError = oxlintDiagnostic({code: undefined, message: 'Unexpected token', filename: 'src/bad.ts', labels: [{span: {offset: 6, length: 1, line: 1, column: 7}}]});
        const finding = oxlintDiagnostic({filename: 'src/good.ts'});

        // When the report is parsed
        const parsed = parseOxlintStdout(oxlintStdout([parseError, finding], 2), '', 1, '/repo', ['src/bad.ts', 'src/good.ts']);

        // Then, as with ESLint's fatal `ruleId: null` message, the parse error is an error and the run goes on
        expect(parsed.exitCode).toBe(1);
        const byFile = Object.fromEntries(parsed.files.map((file) => [file.filePath, file.messages]));
        expect(byFile['/repo/src/bad.ts']).toEqual([
            {filePath: '/repo/src/bad.ts', ruleID: null, severity: LINT_SEVERITY.ERROR, message: 'Parsing error: Unexpected token', line: 1, column: 7},
        ]);
        expect(byFile['/repo/src/good.ts']?.map((message) => message.ruleID)).toEqual(['no-console']);
    });

    it('reports an unused-directive diagnostic with a null ruleID and its own message, not as a parse error', () => {
        // Given unused-directive diagnostics, which carry no code, like parse errors
        const unusedDisable = oxlintDiagnostic({code: undefined, severity: 'warning', message: 'Unused eslint-disable directive (no problems were reported from no-console).'});
        const unusedEnable = oxlintDiagnostic({
            code: undefined,
            severity: 'warning',
            filename: 'src/b.ts',
            message: 'Unused eslint-enable directive (no matching eslint-disable directives were found).',
        });

        // When the report is parsed
        const parsed = parseOxlintStdout(oxlintStdout([unusedDisable, unusedEnable], 2), '', 1, '/repo', ['src/a.ts', 'src/b.ts']);

        // Then each keeps its own message and a null ruleID, with no "Parsing error" prefix, as ESLint reports them,
        // and the message carries the byte range of its label
        const byFile = Object.fromEntries(parsed.files.map((file) => [file.filePath, file.messages]));
        expect(byFile['/repo/src/a.ts']).toEqual([
            {
                filePath: '/repo/src/a.ts',
                ruleID: null,
                severity: LINT_SEVERITY.WARNING,
                message: 'Unused eslint-disable directive (no problems were reported from no-console).',
                line: 3,
                column: 4,
                range: [42, 49],
            },
        ]);
        expect(byFile['/repo/src/b.ts']?.[0]?.message).toBe('Unused eslint-enable directive (no matching eslint-disable directives were found).');
        expect(byFile['/repo/src/b.ts']?.[0]?.ruleID).toBe(null);
    });

    it('rejects a JSON object that is not an oxlint report', () => {
        expect(parseOxlintStdout('{"oops": true}', '', 1, '/repo', []).exitCode).toBe(2);
    });

    it('preserves an oxlint crash exit code above 2', () => {
        expect(parseOxlintStdout('', 'oom', 137, '/repo', []).exitCode).toBe(137);
    });

    it('surfaces an Oxlint fatal through the pipeline the same way an ESLint one does', async () => {
        const parsed = parseOxlintStdout('Failed to parse oxlint configuration file.', '', 1, '/repo', []);
        const pipeline = new Pipeline('/tmp', new StubLinter(parsed), [new Seatbelt(resolveSeatbeltOptions('/tmp', {SEATBELT_DISABLE: '1'}))], new StylishFormatter('/tmp', false));
        const result = await pipeline.run(['.']);
        expect(result.exitCode).toBe(2);
        expect(result.reportText).toContain('Failed to parse Oxlint JSON output');
    });
});

describe('oxlint sharding', () => {
    function shardResult(filePath: string, exitCode: number, messages: LintMessage[] = []): LinterResult {
        return {files: [{filePath, messages}], exitCode, stderr: ''};
    }

    it('interleaves files across shards so adjacent paths land in different buckets', () => {
        const files = Array.from({length: 10}, (_, i) => `src/f${i}.ts`);
        const shards = shardFiles(files, 3);
        expect(shards.map((shard) => shard.length)).toEqual([4, 3, 3]);
        expect(shards.at(0)).toEqual(['src/f0.ts', 'src/f3.ts', 'src/f6.ts', 'src/f9.ts']);
        expect(shards.flat().sort()).toEqual([...files].sort());
    });

    it('a shard count of 1 or more than the file count never drops or duplicates a file', () => {
        const files = ['a.ts', 'b.ts', 'c.ts'];
        expect(shardFiles(files, 1)).toEqual([files]);
        expect(shardFiles(files, 99).flat().sort()).toEqual(files);
        expect(shardFiles(files, 99)).toHaveLength(3);
    });

    it('auto-shards by machine size and honours explicit overrides', () => {
        expect(resolveShardCount(undefined)).toBeGreaterThanOrEqual(1);
        expect(() => resolveShardCount('')).toThrow('--shards');
        expect(resolveShardCount('6')).toBe(6);
        expect(resolveShardCount('auto')).toBe(resolveShardCount(undefined));
        expect(() => resolveShardCount('0')).toThrow('--shards');
        expect(() => resolveShardCount('not-a-number')).toThrow('--shards');
        expect(() => resolveShardCount('-2')).toThrow('--shards');
        expect(() => resolveShardCount('1.5')).toThrow('--shards');
    });

    it('sizes the JS-plugin shards by half the cores, minus the memory one type-aware process needs', () => {
        const gib = 1073741824;
        expect(defaultShardCount(14, 48 * gib)).toBe(7);
        expect(defaultShardCount(14, 18 * gib)).toBe(4);
        expect(defaultShardCount(4, 16 * gib)).toBe(2);
        expect(defaultShardCount(4, 4 * gib)).toBe(1);
        expect(defaultShardCount(1, 64 * gib)).toBe(1);
    });

    it('derives the rule prefix of a jsPlugins entry the way oxlint does', () => {
        expect(
            jsPluginName({
                name: 'rulesdir',
                specifier: './config/oxlint/plugins/expensify-rules.mjs',
            }),
        ).toBe('rulesdir');
        expect(jsPluginName('eslint-plugin-lodash')).toBe('lodash');
        expect(jsPluginName('@dword-design/eslint-plugin-import-alias')).toBe('@dword-design/import-alias');
        expect(jsPluginName('@scope/eslint-plugin')).toBe('@scope');
    });

    /* eslint-disable hosted/naming-convention */
    it('splits the config into a JS-plugin leg without type information and a type-aware leg without JS plugins', () => {
        const config: OxlintConfig = {
            plugins: ['typescript', 'import'],
            jsPlugins: [{name: 'rulesdir', specifier: './plugins/rules.mjs'}, 'eslint-plugin-lodash'],
            options: {typeAware: true},
            ignorePatterns: ['dist/**'],
            rules: {
                'no-console': 'error',
                'typescript/no-floating-promises': 'error',
                'rulesdir/no-onyx-connect': 'error',
                'lodash/import-scope': ['error', 'method'],
            },
            overrides: [
                {
                    files: ['**/*.test.ts'],
                    jsPlugins: ['@dword-design/eslint-plugin-import-alias'],
                    rules: {
                        '@dword-design/import-alias/prefer-alias': 'error',
                        'no-console': 'off',
                    },
                },
                {files: ['**/*.js'], rules: {'rulesdir/no-onyx-connect': 'off'}},
            ],
        };
        const {jsPlugins, typeAware} = deriveLegConfigs(config);

        expect(jsPlugins.options).toEqual({typeAware: false});
        expect(jsPlugins.jsPlugins).toEqual(config.jsPlugins);
        expect(jsPlugins.rules).toEqual(config.rules);
        expect(jsPlugins.overrides).toEqual(config.overrides);

        expect(typeAware.options).toEqual({typeAware: true});
        expect(typeAware).not.toHaveProperty('jsPlugins');
        expect(typeAware.rules).toEqual({
            'no-console': 'error',
            'typescript/no-floating-promises': 'error',
        });
        expect(typeAware.overrides).toEqual([
            {files: ['**/*.test.ts'], rules: {'no-console': 'off'}},
            {files: ['**/*.js'], rules: {}},
        ]);
        expect(typeAware.overrides?.at(0)).not.toHaveProperty('jsPlugins');

        expect(typeAware.ignorePatterns).toEqual(['dist/**']);
        expect(typeAware.plugins).toEqual(['typescript', 'import']);
        expect(config.jsPlugins).toHaveLength(2);
        expect(config.options).toEqual({typeAware: true});
    });
    /* eslint-enable hosted/naming-convention */

    it('drops a finding a later leg repeats for the same file, but keeps one a single leg reports twice', () => {
        const native = makeMessage({ruleID: 'no-console', line: 3, column: 4});
        const typeAwareOnly = makeMessage({
            ruleID: '@typescript-eslint/no-floating-promises',
            line: 9,
            column: 1,
        });
        const twiceInOneLeg = makeMessage({
            ruleID: 'react-hooks/refs',
            line: 12,
            column: 5,
        });
        const merged = mergeShardResults([shardResult('/repo/a.ts', 1, [native, twiceInOneLeg, twiceInOneLeg]), shardResult('/repo/a.ts', 1, [native, typeAwareOnly])]);
        expect(merged.files).toHaveLength(1);
        expect(merged.files.at(0)?.messages).toEqual([native, twiceInOneLeg, twiceInOneLeg, typeAwareOnly]);
    });

    it('keeps a whole-comment unused-directive message once when every leg reports it', () => {
        // Given a directive whose only rule is unused, reported by both legs as one whole-comment message
        const wholeComment = makeMessage({
            ruleID: null,
            severity: LINT_SEVERITY.WARNING,
            message: 'Unused eslint-disable directive (no problems were reported).',
            line: 2,
            column: 1,
            range: [13, 50],
        });

        // When the legs merge
        const merged = mergeShardResults([shardResult('/repo/a.ts', 1, [wholeComment]), shardResult('/repo/a.ts', 1, [wholeComment])]);

        // Then the message appears once, because both legs agree the comment is stale
        expect(merged.files.at(0)?.messages).toEqual([wholeComment]);
    });

    it('keeps only the per-rule message when a mixed directive has one stale rule and one used rule', () => {
        // Given a directive naming a hosted rule (used) and a type-aware rule (stale). The shard skips type-aware
        // rules, so it reports the stale rule by name. The type-aware process skips JS plugins, so it reports the
        // whole comment
        const perRule = makeMessage({
            ruleID: null,
            severity: LINT_SEVERITY.WARNING,
            message: 'Unused eslint-disable directive (no problems were reported from @typescript-eslint/no-explicit-any).',
            line: 2,
            column: 55,
            range: [67, 104],
        });
        const wholeComment = makeMessage({
            ruleID: null,
            severity: LINT_SEVERITY.WARNING,
            message: 'Unused eslint-disable directive (no problems were reported).',
            line: 2,
            column: 1,
            range: [13, 104],
        });

        // When the legs merge
        const merged = mergeShardResults([shardResult('/repo/a.ts', 1, [perRule]), shardResult('/repo/a.ts', 1, [wholeComment])]);

        // Then only the per-rule message stays: the whole-comment message overstates it, since the hosted rule is used
        expect(merged.files.at(0)?.messages).toEqual([perRule]);
    });

    it('does not match a per-rule message to a whole-directive message of another comment', () => {
        // Given the shard flags one rule of the directive on line 2, and the type-aware process flags two other
        // directives as wholly unused, one before it and one after
        const perRule = makeMessage({
            ruleID: null,
            severity: LINT_SEVERITY.WARNING,
            message: 'Unused eslint-disable directive (no problems were reported from @typescript-eslint/no-explicit-any).',
            line: 2,
            column: 55,
            range: [67, 104],
        });
        const before = makeMessage({
            ruleID: null,
            severity: LINT_SEVERITY.WARNING,
            message: 'Unused eslint-disable directive (no problems were reported).',
            line: 1,
            column: 1,
            range: [20, 50],
        });
        const after = makeMessage({
            ruleID: null,
            severity: LINT_SEVERITY.WARNING,
            message: 'Unused eslint-disable directive (no problems were reported).',
            line: 5,
            column: 1,
            range: [200, 240],
        });

        // When the legs merge
        const merged = mergeShardResults([shardResult('/repo/a.ts', 1, [perRule]), shardResult('/repo/a.ts', 1, [before, after])]);

        // Then nothing stays: the type-aware process used the rule on line 2, and the shard used both other directives
        expect(merged.files.at(0)?.messages).toEqual([]);
    });

    it('matches a per-rule message to the whole-directive message that contains it across lines', () => {
        // Given a block directive whose stale type-aware rule is named on line 3. The shard reports that rule on line 3,
        // and the type-aware process reports the whole comment from line 2
        const perRule = makeMessage({
            ruleID: null,
            severity: LINT_SEVERITY.WARNING,
            message: 'Unused eslint-disable directive (no problems were reported from @typescript-eslint/no-explicit-any).',
            line: 3,
            column: 4,
            range: [60, 97],
        });
        const wholeComment = makeMessage({
            ruleID: null,
            severity: LINT_SEVERITY.WARNING,
            message: 'Unused eslint-disable directive (no problems were reported).',
            line: 2,
            column: 1,
            range: [13, 100],
        });

        // When the legs merge
        const merged = mergeShardResults([shardResult('/repo/a.ts', 1, [perRule]), shardResult('/repo/a.ts', 1, [wholeComment])]);

        // Then only the per-rule message stays, because the rule name sits inside the whole comment's range, whatever line it is on
        expect(merged.files.at(0)?.messages).toEqual([perRule]);
    });

    it("keeps nothing when each leg flags only the other leg's rule of a used directive", () => {
        // Given a directive naming a hosted rule and a type-aware rule, both used. Each leg runs only one of them, so
        // each flags the other's rule as unused
        const shardFlagsTypeAware = makeMessage({
            ruleID: null,
            severity: LINT_SEVERITY.WARNING,
            message: 'Unused eslint-disable directive (no problems were reported from @typescript-eslint/no-explicit-any).',
            line: 2,
            column: 55,
            range: [67, 104],
        });
        const typeAwareFlagsHosted = makeMessage({
            ruleID: null,
            severity: LINT_SEVERITY.WARNING,
            message: 'Unused eslint-disable directive (no problems were reported from hosted/naming-convention).',
            line: 2,
            column: 29,
            range: [41, 65],
        });

        // When the legs merge
        const merged = mergeShardResults([shardResult('/repo/a.ts', 1, [shardFlagsTypeAware]), shardResult('/repo/a.ts', 1, [typeAwareFlagsHosted])]);

        // Then nothing stays: the leg that runs each rule uses it, so either message would flag a working comment
        expect(merged.files.at(0)?.messages).toEqual([]);
    });

    it('drops a bare directive the type-aware leg used', () => {
        // Given a bare directive over a type-aware finding. The type-aware process suppresses it and reports nothing.
        // The shard does not run the rule, so it sees an unused comment
        const wholeComment = makeMessage({
            ruleID: null,
            severity: LINT_SEVERITY.WARNING,
            message: 'Unused eslint-disable directive (no problems were reported).',
            line: 2,
            column: 1,
            range: [13, 50],
        });

        // When the legs merge
        const merged = mergeShardResults([shardResult('/repo/a.ts', 1, [wholeComment]), shardResult('/repo/a.ts', 0, [])]);

        // Then it is dropped, because the leg that runs the rule uses the comment
        expect(merged.files.at(0)?.messages).toEqual([]);
    });

    it('keeps an unused-directive message of a file only one leg linted', () => {
        // Given a file only the shard lints, because the type-aware process left it out
        const wholeComment = makeMessage({
            ruleID: null,
            severity: LINT_SEVERITY.WARNING,
            message: 'Unused eslint-disable directive (no problems were reported).',
            line: 2,
            column: 1,
            range: [13, 50],
        });

        // When the legs merge
        const merged = mergeShardResults([shardResult('/repo/a.ts', 1, [wholeComment]), shardResult('/repo/b.ts', 0, [])]);

        // Then the message stays: the only leg that linted the file reported it
        expect(merged.files.at(0)?.messages).toEqual([wholeComment]);
    });

    it('still dedupes an unused-directive message both sharded legs report, and keeps parse errors as today', () => {
        // Given two legs for one file: both report one unused-directive message, and only the first reports a
        // parse-error-shaped message with a null ruleID
        const unused = makeMessage({ruleID: null, message: 'Unused oxlint-disable directive (no problems were reported from no-console).', line: 10, column: 1, range: [80, 90]});
        const parseError = makeMessage({ruleID: null, message: 'Parsing error: Unexpected token', line: 11, column: 1});

        // When the legs merge
        const merged = mergeShardResults([shardResult('/repo/a.ts', 1, [unused, parseError]), shardResult('/repo/a.ts', 1, [unused])]);

        // Then the unused message appears once, because both legs report it, and the parse error is deduped as before
        expect(merged.files.at(0)?.messages).toEqual([unused, parseError]);
    });

    it('retries a leg that died, not one that failed deterministically', () => {
        expect(isTransientFailure('', 137)).toBe(true);
        expect(isTransientFailure('Error running tsgolint: "exit status: signal: 9 (SIGKILL)"\n', 1)).toBe(true);
        expect(isTransientFailure(oxlintStdout([]), 137)).toBe(true);
        expect(isTransientFailure(oxlintStdout([]), 134)).toBe(true);
        expect(isTransientFailure(oxlintStdout([oxlintDiagnostic({code: undefined, labels: [], message: 'Error running JS plugin.\nError: plugin blew up'})]), 1)).toBe(false);
        expect(isTransientFailure(oxlintStdout([oxlintDiagnostic()], 1), 1)).toBe(false);
        expect(isTransientFailure(oxlintStdout([]), 0)).toBe(false);
    });

    it('merges shards by concatenating files and taking the worst exit code', () => {
        const merged = mergeShardResults([shardResult('/repo/a.ts', 0, [makeMessage()]), shardResult('/repo/b.ts', 1, [makeMessage()]), shardResult('/repo/c.ts', 0)]);
        expect(merged.exitCode).toBe(1);
        expect(merged.files.map((file) => file.filePath)).toEqual(['/repo/a.ts', '/repo/b.ts', '/repo/c.ts']);
    });

    it('a crashed JS plugin in one shard is fatal and dominates clean shards', () => {
        const clean = parseOxlintStdout(oxlintStdout([oxlintDiagnostic()], 1), '', 1, '/repo', ['src/a.ts']);
        const crash = parseOxlintStdout(oxlintStdout([oxlintDiagnostic({code: undefined, labels: [], message: 'Error running JS plugin.\nError: plugin blew up'})]), '', 1, '/repo', [
            'src/b.ts',
        ]);
        const merged = mergeShardResults([clean, crash]);
        expect(merged.exitCode).toBe(2);
        expect(merged.stderr).toContain('plugin blew up');
    });

    it('only a shard that produced no JSON is worth retrying', () => {
        expect(producedNoJSON('')).toBe(true);
        expect(producedNoJSON('Failed to parse oxlint configuration file.\n  x Rule not found\n')).toBe(true);

        expect(producedNoJSON(oxlintStdout([oxlintDiagnostic({code: undefined, labels: [], message: 'Error running JS plugin.\nError: plugin blew up'})]))).toBe(false);
        expect(producedNoJSON(oxlintStdout([oxlintDiagnostic()], 1))).toBe(false);
        expect(producedNoJSON(oxlintStdout([]))).toBe(false);

        expect(producedNoJSON(`No files found to lint.\n${oxlintStdout([])}`)).toBe(false);
    });
});

describe('oxlint rule names', () => {
    it('every rule id in the oxlint seatbelt is one the enabled config still produces through the mapping', async () => {
        const root = path.join(import.meta.dir, '..', '..');
        const config = await loadOxlintConfig(root);
        const configuredRules = [config.rules, ...(config.overrides ?? []).map((override) => override.rules)].flatMap((rules) => Object.keys(rules ?? {}));
        const toDiagnosticCode = (rule: string) => {
            const slash = rule.lastIndexOf('/');
            return slash < 0 ? `eslint(${rule})` : `${rule.slice(0, slash).replace('jsx-a11y', 'jsx_a11y')}(${rule.slice(slash + 1)})`;
        };
        const reachable = new Set(configuredRules.map((rule) => oxlintCodeToESLintRuleID(toDiagnosticCode(rule))));

        const {data} = parseSeatbeltTSV(fs.readFileSync(path.join(root, SEATBELT_TSV_RELATIVE), 'utf8'));
        const seatbeltRuleIDs = new Set(
            [...data.values()].flatMap((file) => file.lines.map((line) => (line.ruleID.startsWith(`${NO_DEPRECATED_RULE_ID}/`) ? NO_DEPRECATED_RULE_ID : line.ruleID))),
        );

        expect(seatbeltRuleIDs.size).toBeGreaterThan(20);
        expect([...seatbeltRuleIDs].filter((ruleID) => !reachable.has(ruleID))).toEqual([]);
    });
});

function knownOxlintPlugins(schema: unknown): string[] {
    if (typeof schema !== 'object' || schema === null || !('definitions' in schema)) {
        return [];
    }
    const definitions: unknown = schema.definitions;
    if (typeof definitions !== 'object' || definitions === null || !('LintPluginOptionsSchema' in definitions)) {
        return [];
    }
    const pluginSchema: unknown = definitions.LintPluginOptionsSchema;
    if (typeof pluginSchema !== 'object' || pluginSchema === null || !('enum' in pluginSchema) || !Array.isArray(pluginSchema.enum)) {
        return [];
    }
    return pluginSchema.enum.filter((entry): entry is string => typeof entry === 'string');
}

describe('oxlint config', () => {
    it('names only plugins oxlint knows, at the root and in every override', async () => {
        // oxlint accepts an unknown plugin name in an override and silently runs none of its rules.
        const root = path.join(import.meta.dir, '..', '..');
        const known = new Set(knownOxlintPlugins(JSON.parse(fs.readFileSync(path.join(root, 'node_modules/oxlint/configuration_schema.json'), 'utf8'))));
        expect(known.size).toBeGreaterThan(5);

        const config = await loadOxlintConfig(root);
        const named = [config.plugins, ...(config.overrides ?? []).map((override) => override.plugins)].flatMap((plugins: unknown) =>
            Array.isArray(plugins) ? plugins.map((entry: unknown) => entry) : [],
        );
        expect(named.filter((plugin) => typeof plugin !== 'string' || !known.has(plugin))).toEqual([]);
    });
});

describe('JSONFormatter', () => {
    it('emits the linter-agnostic message list, warnings included', () => {
        const messages = [makeMessage(), makeMessage({severity: LINT_SEVERITY.WARNING, ruleID: 'no-debugger'})];
        const result = new JSONFormatter().format(messages);
        expect(JSON.parse(result.text)).toEqual({
            messages,
            errorCount: 1,
            warningCount: 1,
        });
        expect(result.errorCount).toBe(1);
        expect(result.warningCount).toBe(1);
    });

    it('emits an empty report that still parses, rather than an empty string', () => {
        const result = new JSONFormatter().format([]);
        expect(JSON.parse(result.text)).toEqual({
            messages: [],
            errorCount: 0,
            warningCount: 0,
        });
    });
});

describe('StylishFormatter', () => {
    it('shows the disable comment name next to the ESLint rule ID when they differ', () => {
        // Given a finding whose disable comment needs the oxlint name and one that does not
        const hosted = makeMessage({ruleID: '@typescript-eslint/naming-convention', disableID: 'hosted/naming-convention'});
        const native = makeMessage();

        // When the report is formatted
        const result = new StylishFormatter('/tmp', false).format([hosted, native]);

        // Then the hosted line shows the name to write in the comment and nothing else changes
        expect(result.text).toContain('src/file.ts:1:1\n  error  x  @typescript-eslint/naming-convention (disable as hosted/naming-convention)');
        expect(result.text).toContain('src/file.ts:1:1\n  error  x  no-console\n');
        expect(result.text).not.toContain('no-console (disable as');
    });
});

describe('Pipeline', () => {
    it('returns the linter exit code when the linter itself crashed', async () => {
        const pipeline = new Pipeline(
            '/tmp',
            new StubLinter({files: [], exitCode: 2, stderr: 'oops'}),
            [new Seatbelt(resolveSeatbeltOptions('/tmp', {SEATBELT_DISABLE: '1'}))],
            new StylishFormatter('/tmp', false),
        );
        const result = await pipeline.run(['.']);
        expect(result.exitCode).toBe(2);
        expect(result.reportText).toBe('oops');
    });
});
