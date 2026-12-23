import {afterAll, afterEach, beforeEach, describe, expect, it, jest, mock, setDefaultTimeout} from 'bun:test';
import type {Mock} from 'bun:test';

import Git from '@scripts/utils/Git';
import DummyTranslator from '@scripts/utils/Translator/DummyTranslator';
import Translator from '@scripts/utils/Translator/Translator';
import {TsrsApi} from '@scripts/utils/TSCompilerUtils';

import {Str} from 'expensify-common';
import fs from 'fs';
import os from 'os';
import path from 'path';

// Each test shells out to the real `oxfmt` binary (twice per locale) plus file I/O, so under a loaded CI runner a
// test can spike well past the default 5000ms per-test timeout (measured spikes of 4-11s vs a ~275ms healthy peak),
// which killed the in-flight `oxfmt` subprocess with SIGTERM and flaked the run. 30s matches the CIGitLogic timeout
// and leaves ample headroom over the worst observed contention.
setDefaultTimeout(30000);

let processExitSpy: Mock<typeof process.exit>;
let consoleErrorSpy: Mock<typeof console.error>;

/**
 * Swaps the `en` strings the script reads as its source of truth. Re-mocking per call rather than reading a mutable
 * variable through a getter: `generateTranslations` imports `en` as a default binding, which Bun resolves once at
 * link time, so a getter would only ever be read for the first test.
 *
 * The first call has to happen before `generateTranslations` is imported below, because mock.module patches the
 * shared module registry entry and existing bindings only pick that up if the patch lands first. `bun test
 * --isolate` keeps the replacement from reaching the other files in tests/tooling.
 */
async function setMockEn(strings: unknown) {
    await mock.module('@src/languages/en', () => ({default: strings}));
}

await setMockEn((await import('@src/languages/en')).default);

// Must be imported after setMockEn above so it reads the mocked `en`.
const {default: generateTranslations, GENERATED_FILE_PREFIX} = await import('@scripts/generateTranslations');

// `Git` is a class of static methods, so the three the script calls can be spied on directly. Its remaining
// methods are left real: the script never reaches them under --dry-run, and stubbing them would only hide it if
// that changed. `openai` needs no stub either - the script builds a DummyTranslator under --dry-run and never
// constructs the OpenAI client.
const mockIsValidRef = jest.spyOn(Git, 'isValidRef');
const mockDiff = jest.spyOn(Git, 'diff');
const mockShow = jest.spyOn(Git, 'show');

let tempDir: string;
let LANGUAGES_DIR: string;
let EN_PATH: string;
let IT_PATH: string;

describe('generateTranslations', () => {
    const ORIGINAL_ARGV = process.argv;

    beforeEach(() => {
        // @ts-expect-error -- process.exit is deliberately made non-terminating so the generator can be asserted.
        processExitSpy = jest.spyOn(process, 'exit').mockImplementation(() => undefined);
        consoleErrorSpy = jest.spyOn(console, 'error');

        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'translations-test-'));
        LANGUAGES_DIR = path.join(tempDir, 'src/languages');
        EN_PATH = path.join(LANGUAGES_DIR, 'en.ts');
        IT_PATH = path.join(LANGUAGES_DIR, 'it.ts');
        fs.mkdirSync(LANGUAGES_DIR, {recursive: true});

        // Patch env to redirect script to temp path
        process.env.LANGUAGES_DIR = LANGUAGES_DIR;

        // Set dry-run flag for tests
        process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it'];

        // Reset Git mocks to default behavior for each test
        mockIsValidRef.mockReset();
        mockDiff.mockReset();
        mockShow.mockReset();

        // Default to invalid ref unless explicitly mocked otherwise
        mockIsValidRef.mockReturnValue(false);
        mockDiff.mockReturnValue({files: [], hasChanges: false});
        mockShow.mockImplementation(() => {
            throw new Error('Git show not mocked for this test');
        });
    });

    afterEach(() => {
        fs.rmSync(LANGUAGES_DIR, {recursive: true, force: true});
        delete process.env.LANGUAGES_DIR;
        jest.clearAllMocks();
    });

    afterAll(() => {
        process.argv = ORIGINAL_ARGV;
        jest.restoreAllMocks();
    });

    describe('full translations', () => {
        it('translates nested structures', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    greeting: 'Hello',
                    farewell: 'Goodbye',
                    unnecessaryTemplate: \`This template contains no spans\`,
                    message: (username: string, count: number) => \`Hi \${username}, you have \${count} messages\`,
                    some: {
                        nested: {
                            str: 'nested string',
                            fnc: ({destructuredArg}) => \`My template string contains a single \${destructuredArg} argument\`,
                        }
                    }
                };
                export default strings;
            `),
                'utf8',
            );
            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');
            expect(itContent).toStrictEqual(
                `${GENERATED_FILE_PREFIX}${Str.dedent(`
                import type en from './en';
                const strings = {
                    greeting: '[it] Hello',
                    farewell: '[it] Goodbye',
                    unnecessaryTemplate: \`[it] This template contains no spans\`,
                    message: (username: string, count: number) => \`[it] Hi \${username}, you have \${count} messages\`,
                    some: {
                        nested: {
                            str: '[it] nested string',
                            fnc: ({destructuredArg}) => \`[it] My template string contains a single \${destructuredArg} argument\`,
                        },
                    },
                };
                export default strings;
            `)}`,
            );
        });

        it("doesn't translate strings or templates used in control flows", async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                import Log from '@libs/Log';
                import CONST from '@src/CONST';

                if (CONST.REPORT.TYPE.EXPENSE == 'true') {
                    Log.info('This should not be translated');
                    console.log('This should not be translated either');
                }
                function myFunction(myVariable: string): boolean | string {
                    if (myVariable === 'Hello world') {
                        return true;
                    } else {
                        switch (myVariable) {
                            case 'Hello':
                                return true;
                            case 'Goodbye':
                                return false;
                            default:
                                return myVariable === 'Goodnight' ? 'Moon' : 'Sun';
                        }
                    }
                }
                const strings = {
                    [\`hello\`]: 'world',
                };
                const moreStrings = {
                    [\`key\${strings.hello}\`]: 'more',
                };
            `),
                'utf8',
            );
            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');
            expect(itContent).toStrictEqual(
                `${GENERATED_FILE_PREFIX}${Str.dedent(`
                import Log from '@libs/Log';

                import CONST from '@src/CONST';

                import type en from './en';
                if (CONST.REPORT.TYPE.EXPENSE == 'true') {
                    Log.info('This should not be translated');
                    console.log('This should not be translated either');
                }
                function myFunction(myVariable: string): boolean | string {
                    if (myVariable === 'Hello world') {
                        return true;
                    } else {
                        switch (myVariable) {
                            case 'Hello':
                                return true;
                            case 'Goodbye':
                                return false;
                            default:
                                return myVariable === 'Goodnight' ? '[it] Moon' : '[it] Sun';
                        }
                    }
                }
                const strings = {
                    [\`hello\`]: '[it] world',
                };
                const moreStrings = {
                    [\`key\${strings.hello}\`]: '[it] more',
                };
            `)}`,
            );
        });

        it('handles nested template expressions', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    simple: (name: string, greeting: string) => \`\${greeting} good sir \${name}!\`,
                    simpleWithDotNotation: (myParams: {name: string; greeting: string}) => \`\${myParams.greeting} good sir \${myParams.greeting}!\`,
                    complex: (action: {actionName: string}) => \`Edit \${action.actionName === 'shouldNotBeTranslated' ? 'expense' : 'comment'}\`,
                    complexWithNullishCoalesce: (name: string) => \`Pay \${name ?? 'someone'}\`,
                    complexWithFalsyCoalesce: (name: string) => \`Pay \${name || 'someone'}\`,
                    extraComplex: (payer: string) => \`\${payer ? \`\${payer} as payer \` : ''}paid elsewhere\`,
                    extraComplexButJustWhitespace: (payer: string) => \`\${payer ? \`\${payer} \` : ''}paid elsewhere\`,
                    whiteSpaceWithComplexSpans: (shouldBeFormal: string, name: string) => \`\${shouldBeFormal ? 'Salutations' : 'Sup'} \${shouldBeFormal ? \`Sir \${name}\` : \` \${name}\`}}\`,
                    evenMoreComplex: (someBool: boolean, someOtherBool: boolean) => \`\${someBool ? \`\${someOtherBool ? 'Hello' : 'Goodbye'} moon\` : 'Goodnight, moon' }, friend\`,
                    tooComplex: (numScanning: number, numPending: number) => {
                        const statusText: string[] = [];
                        if (numScanning > 0) {
                            statusText.push(\`\${numScanning} scanning\`);
                        }
                        if (numPending > 0) {
                            statusText.push(\`\${numPending} pending\`);
                        }
                        return statusText.length > 0 ? \`1 expense (\${statusText.join(', ')})\` : '1 expense';
                    },
                    unrealisticallyComplex: (numScanning: number, numPending: number) =>
                        \`\${(() => {
                            const statusText: string[] = [];
                            if (numScanning > 0) {
                                statusText.push(\`\${numScanning} scanning\`);
                            }
                            if (numPending > 0) {
                                statusText.push(\`\${numPending} pending\`);
                            }
                            return statusText.length > 0 ? \`1 expense (\${statusText.join(', ')})\` : '1 expense';
                        })()} If someone really uses an IIFE in here, then we've got bigger problems.\`,
                };
                export default strings;
            `),
                'utf8',
            );
            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');
            expect(itContent).toStrictEqual(
                `${GENERATED_FILE_PREFIX}${Str.dedent(`
                import type en from './en';
                const strings = {
                    simple: (name: string, greeting: string) => \`[it] \${greeting} good sir \${name}!\`,
                    simpleWithDotNotation: (myParams: {name: string; greeting: string}) => \`[it] \${myParams.greeting} good sir \${myParams.greeting}!\`,
                    complex: (action: {actionName: string}) => \`[it] Edit \${action.actionName === 'shouldNotBeTranslated' ? '[it] expense' : '[it] comment'}\`,
                    complexWithNullishCoalesce: (name: string) => \`[it] Pay \${name ?? '[it] someone'}\`,
                    complexWithFalsyCoalesce: (name: string) => \`[it] Pay \${name || '[it] someone'}\`,
                    extraComplex: (payer: string) => \`[it] \${payer ? \`[it] \${payer} as payer \` : ''}paid elsewhere\`,
                    extraComplexButJustWhitespace: (payer: string) => \`[it] \${payer ? \`\${payer} \` : ''}paid elsewhere\`,
                    whiteSpaceWithComplexSpans: (shouldBeFormal: string, name: string) => \`\${shouldBeFormal ? '[it] Salutations' : '[it] Sup'} \${shouldBeFormal ? \`[it] Sir \${name}\` : \` \${name}\`}}\`,
                    evenMoreComplex: (someBool: boolean, someOtherBool: boolean) => \`[it] \${someBool ? \`[it] \${someOtherBool ? '[it] Hello' : '[it] Goodbye'} moon\` : '[it] Goodnight, moon'}, friend\`,
                    tooComplex: (numScanning: number, numPending: number) => {
                        const statusText: string[] = [];
                        if (numScanning > 0) {
                            statusText.push(\`[it] \${numScanning} scanning\`);
                        }
                        if (numPending > 0) {
                            statusText.push(\`[it] \${numPending} pending\`);
                        }
                        return statusText.length > 0 ? \`[it] 1 expense (\${statusText.join(', ')})\` : '[it] 1 expense';
                    },
                    unrealisticallyComplex: (numScanning: number, numPending: number) =>
                        \`[it] \${(() => {
                            const statusText: string[] = [];
                            if (numScanning > 0) {
                                statusText.push(\`[it] \${numScanning} scanning\`);
                            }
                            if (numPending > 0) {
                                statusText.push(\`[it] \${numPending} pending\`);
                            }
                            return statusText.length > 0 ? \`[it] 1 expense (\${statusText.join(', ')})\` : '[it] 1 expense';
                        })()} If someone really uses an IIFE in here, then we've got bigger problems.\`,
                };
                export default strings;
            `)}`,
            );
        });

        it('handles repeated ternaries in complex expressions', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    updateReportFieldAllOptionsDisabled: (count: number, enabled: boolean, option: string) => {
                        if (toggledOptionsCount > 1) {
                            return \`\${enabled ? 'enabled' : 'disabled'} all options for "\${option}".\`;
                        }
                        return \`\${enabled ? 'enabled' : 'disabled'} the option "\${option}" for the report field "\${option}", making all options \${enabled ? 'enabled' : 'disabled'}\`;
                    },
                };
                export default strings;
            `),
                'utf8',
            );
            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');
            expect(itContent).toStrictEqual(
                `${GENERATED_FILE_PREFIX}${Str.dedent(`
                import type en from './en';
                const strings = {
                    updateReportFieldAllOptionsDisabled: (count: number, enabled: boolean, option: string) => {
                        if (toggledOptionsCount > 1) {
                            return \`[it] \${enabled ? '[it] enabled' : '[it] disabled'} all options for "\${option}".\`;
                        }
                        return \`[it] \${enabled ? '[it] enabled' : '[it] disabled'} the option "\${option}" for the report field "\${option}", making all options \${enabled ? '[it] enabled' : '[it] disabled'}\`;
                    },
                };
                export default strings;
            `)}`,
            );
        });

        it('Handles context annotations', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    // @context As in a financial institution
                    bank: 'Bank',
                    // @context As in a financial institution
                    bankTemplate: \`Bank\`,
                    // @context As in an aviation maneuver
                    aviationBank: 'Bank',
                    // This key has regular comments mixed with context-comments
                    // eslint-disable-next-line max-len
                    // @context foo
                    foo: 'Foo',
                    // @context bar
                    // What about if the context comment isn't the last comment?
                    bar: 'Bar',
                    some: {
                        nested: {
                            // @context nested
                            str: 'nested string',
                            // @context for my template function
                            func: ({destructuredArg}) => \`My template string contains a single \${destructuredArg} argument\`,
                        },
                    },
                    // @context will be applied to both translations
                    boolFunc: (flag: boolean) => flag ? 'ValueIfTrue' : 'ValueIfFalse',
                    separateContextTernaries: ((flag: boolean) => flag ? /* @context only for true */ 'True with context' : 'False without context'),
                    // @context formal greeting, only provided to outermost template translation
                    onlyInTopLevelOfTemplates: (name: string) =>
                        \`Salutations, \${name ?? /* @context inline context */ 'my very good friend'}\`,
                };
                export default strings;
            `),
                'utf8',
            );
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');
            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');
            expect(itContent).toStrictEqual(
                `${GENERATED_FILE_PREFIX}${Str.dedent(`
                import type en from './en';
                const strings = {
                    bank: '[it][ctx: As in a financial institution] Bank',
                    bankTemplate: \`[it][ctx: As in a financial institution] Bank\`,
                    aviationBank: '[it][ctx: As in an aviation maneuver] Bank',
                    foo: '[it][ctx: foo] Foo',
                    bar: '[it][ctx: bar] Bar',
                    some: {
                        nested: {
                            str: '[it][ctx: nested] nested string',
                            func: ({destructuredArg}) => \`[it][ctx: for my template function] My template string contains a single \${destructuredArg} argument\`,
                        },
                    },
                    boolFunc: (flag: boolean) => (flag ? '[it][ctx: will be applied to both translations] ValueIfTrue' : '[it][ctx: will be applied to both translations] ValueIfFalse'),
                    separateContextTernaries: (flag: boolean) => (flag ? '[it][ctx: only for true] True with context' : '[it] False without context'),
                    onlyInTopLevelOfTemplates: (name: string) =>
                        \`[it][ctx: formal greeting, only provided to outermost template translation] Salutations, \${name ?? '[it][ctx: inline context] my very good friend'}\`,
                };
                export default strings;
            `)}`,
            );

            // Verify no @context comments leaked into the output
            expect(itContent).not.toContain('@context');

            // Verify the translator was called with the correct context values
            expect(translateSpy).toHaveBeenCalledWith('it', 'Bank', 'As in a financial institution', expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('it', 'Bank', 'As in an aviation maneuver', expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('it', 'Foo', 'foo', expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('it', 'Bar', 'bar', expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('it', 'nested string', 'nested', expect.anything());
            // eslint-disable-next-line no-template-curly-in-string
            expect(translateSpy).toHaveBeenCalledWith('it', 'My template string contains a single ${destructuredArg} argument', 'for my template function', expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('it', 'ValueIfTrue', 'will be applied to both translations', expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('it', 'ValueIfFalse', 'will be applied to both translations', expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('it', 'True with context', 'only for true', expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('it', 'False without context', undefined, expect.anything());
            // Complex template expression with nullish coalesce gets serialized with hash for the complex span
            // We just verify it was called with the context, not the exact hash value
            expect(translateSpy).toHaveBeenCalledWith('it', expect.stringContaining('Salutations'), 'formal greeting, only provided to outermost template translation', expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('it', 'my very good friend', 'inline context', expect.anything());
        });

        it('does not include any comments in generated translation files', async () => {
            // Given context comments and literal comment markers, only actual comments should be removed.
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    // Regular comment before a string
                    greeting: 'Hello',
                    // @context As in a financial institution
                    bank: 'Bank',
                    /* Multi-line comment
                       spanning several lines */
                    farewell: 'Goodbye',
                    /* @context inline multi-line */ inline: 'Inline',
                    // eslint-disable-next-line max-len
                    longString: 'This is a very long string',
                    literalMarkers: 'https://example.com/*literal*/',
                    templateMarkers: (name: string) => \`Hello \${name} // literal /* text */\`,
                };
                export default strings;
            `),
                'utf8',
            );
            // When the native printer emits translations, parsed trivia distinguishes comments from string content.
            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Then comments disappear without removing literal markers from translated strings or templates.
            const contentAfterPrefix = itContent.substring(GENERATED_FILE_PREFIX.length);
            const contentWithoutMarkers = contentAfterPrefix.replaceAll('https://example.com/*literal*/', '').replaceAll('// literal /* text */', '');
            expect(contentWithoutMarkers).not.toContain('//');
            expect(contentWithoutMarkers).not.toContain('/*');
            expect(contentWithoutMarkers).not.toContain('*/');
            expect(contentAfterPrefix).not.toContain('@context');
            expect(contentAfterPrefix).not.toContain('eslint-disable');

            // Verify translations still work correctly
            expect(itContent).toContain('[it][ctx: As in a financial institution] Bank');
            expect(itContent).toContain('[it] Hello');
            expect(itContent).toContain('[it] Goodbye');
            expect(itContent).toContain('[it] https://example.com/*literal*/');
            expect(itContent).toContain(`[it] Hello \${name} // literal /* text */`);
        });

        it("doesn't request duplicate translations", async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    greeting: 'Hello',
                    farewell: 'Goodbye',
                    repeatGreeting: \`Hello\`,
                    nested: {
                        anotherGreeting: 'Hello',
                        anotherFarewell: 'Goodbye',
                    },
                    // @context diff
                    greetingWithDifferentContext: 'Hello',
                };
                export default strings;
            `),
                'utf8',
            );
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');
            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');
            expect(itContent).toStrictEqual(
                `${GENERATED_FILE_PREFIX}${Str.dedent(`
                import type en from './en';
                const strings = {
                    greeting: '[it] Hello',
                    farewell: '[it] Goodbye',
                    repeatGreeting: \`[it] Hello\`,
                    nested: {
                        anotherGreeting: '[it] Hello',
                        anotherFarewell: '[it] Goodbye',
                    },
                    greetingWithDifferentContext: '[it][ctx: diff] Hello',
                };
                export default strings;
            `)}`,
            );
            expect(translateSpy).toHaveBeenCalledTimes(3);
            expect(translateSpy).toHaveBeenNthCalledWith(1, 'it', 'Hello', undefined, expect.anything());
            expect(translateSpy).toHaveBeenNthCalledWith(2, 'it', 'Goodbye', undefined, expect.anything());
            expect(translateSpy).toHaveBeenNthCalledWith(3, 'it', 'Hello', 'diff', expect.anything());
        });

        it("doesn't translate type annotations", async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    myFunc: ({brand}: {brand: 'Apple' | 'Google'}) => \`\${brand} Phone\`,
                };
                export default strings;
            `),
                'utf8',
            );
            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');
            expect(itContent).toStrictEqual(
                `${GENERATED_FILE_PREFIX}${Str.dedent(`
                import type en from './en';
                const strings = {
                    myFunc: ({brand}: {brand: 'Apple' | 'Google'}) => \`[it] \${brand} Phone\`,
                };
                export default strings;
            `)}`,
            );
        });

        it('unescapes unicode', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    hello: 'こんにちは',
                    world: 'world',
                };
                export default strings;
            `),
                'utf8',
            );
            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');
            expect(itContent).toStrictEqual(
                `${GENERATED_FILE_PREFIX}${Str.dedent(`
                import type en from './en';
                const strings = {
                    hello: '[it] こんにちは',
                    world: '[it] world',
                };
                export default strings;
            `)}`,
            );
        });
    });

    describe('incremental translations', () => {
        it('reuses existing translations from --compare-ref with git diff', async () => {
            // Create English source with one new string
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    greeting: 'Hello',
                    unchanged: 'Unchanged',
                    func: (name: string) => \`Hello \${name}\`,
                    noSubstitutionTemplate: \`Salutations\`,
                    complexFunc: (numScanning: number, numPending: number) => {
                        const statusText: string[] = [];
                        if (numScanning > 0) {
                            statusText.push(\`\${numScanning} scanning\`);
                        }
                        if (numPending > 0) {
                            statusText.push(\`\${numPending} pending\`);
                        }
                        return statusText.length > 0 ? \`1 expense (\${statusText.join(', ')})\` : '1 expense';
                    },
                    extraComplex: (payer: string) => \`\${payer ? \`\${payer} as payer \` : ''}paid elsewhere\`,
                    newKey: 'New value!',
                };
                export default strings;
            `),
                'utf8',
            );

            // Create existing Italian translation without the new key
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    greeting: '[it] Hello',
                    unchanged: '[it] Unchanged',
                    func: (name: string) => \`[it] Hello \${name}\`,
                    noSubstitutionTemplate: \`[it] Salutations\`,
                    complexFunc: (numScanning: number, numPending: number) => {
                        const statusText: string[] = [];
                        if (numScanning > 0) {
                            statusText.push(\`[it] \${numScanning} scanning\`);
                        }
                        if (numPending > 0) {
                            statusText.push(\`[it] \${numPending} pending\`);
                        }
                        return statusText.length > 0 ? \`[it] 1 expense (\${statusText.join(', ')})\` : '[it] 1 expense';
                    },
                    extraComplex: (payer: string) => \`[it] \${payer ? \`[it] \${payer} as payer \` : ''}paid elsewhere\`,
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock Git.diff to show only the new key was added
            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set([17]), // Line with newKey
                        removedLines: new Set(),
                        modifiedLines: new Set(),
                    },
                ],
                hasChanges: true,
            });

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'main'];
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Should preserve all existing translations
            expect(itContent).toContain('[it] Hello');
            expect(itContent).toContain('[it] Unchanged');
            // eslint-disable-next-line no-template-curly-in-string
            expect(itContent).toContain('[it] Hello ${name}');
            expect(itContent).toContain('[it] Salutations');

            // Should add the new translation
            expect(itContent).toContain('[it] New value!');

            // Should only translate the new string
            expect(translateSpy).toHaveBeenCalledTimes(1);
            expect(translateSpy).toHaveBeenCalledWith('it', 'New value!', undefined, expect.anything());
        });

        it('translates only specified paths when --paths is provided', async () => {
            const strings = {
                greeting: 'Hello',
                farewell: 'Goodbye',
                common: {
                    save: 'Save',
                    cancel: 'Cancel',
                },
                errors: {
                    generic: 'An error occurred',
                    network: 'Network error',
                },
            };
            await setMockEn(strings);

            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = ${JSON.stringify(strings)};
                export default strings;
            `),
                'utf8',
            );

            // Create existing Italian translation file with some existing translations
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    greeting: '[it] Hello',
                    farewell: '[it] Goodbye',
                    common: {
                        save: '[it] Old Save Translation',
                        cancel: '[it] Cancel',
                    },
                    errors: {
                        generic: '[it] Old Error Translation',
                        network: '[it] Network error',
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            // Override process.argv to specify only certain paths
            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--paths', 'common.save,errors.generic'];

            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Only the specified paths should be retranslated with new translations
            expect(itContent).toContain('[it] Save'); // Should be retranslated
            expect(itContent).toContain('[it] An error occurred'); // Should be retranslated

            // Other paths should remain unchanged from their existing translations
            expect(itContent).toContain('[it] Hello'); // Should remain unchanged
            expect(itContent).toContain('[it] Goodbye'); // Should remain unchanged
            expect(itContent).toContain('[it] Cancel'); // Should remain unchanged
            expect(itContent).toContain('[it] Network error'); // Should remain unchanged

            // Old translations should be replaced
            expect(itContent).not.toContain('[it] Old Save Translation');
            expect(itContent).not.toContain('[it] Old Error Translation');

            expect(translateSpy).toHaveBeenCalledTimes(2);
            expect(translateSpy).toHaveBeenCalledWith('it', 'Save', undefined, expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('it', 'An error occurred', undefined, expect.anything());
        });

        it('translates nested paths when parent path is specified', async () => {
            const strings = {
                greeting: 'Hello',
                common: {
                    save: 'Save',
                    cancel: 'Cancel',
                    nested: {
                        deep: 'Deep value',
                    },
                },
                errors: {
                    generic: 'An error occurred',
                },
            };

            await setMockEn(strings);

            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = ${JSON.stringify(strings)};
                export default strings;
            `),
                'utf8',
            );

            // Create existing Italian translation file
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    greeting: '[it] Hello (existing)',
                    common: {
                        save: '[it] Save (existing)',
                        cancel: '[it] Cancel (existing)',
                        nested: {
                            deep: '[it] Deep value (existing)',
                        },
                    },
                    errors: {
                        generic: '[it] An error occurred (existing)',
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            // Override process.argv to specify parent path
            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--paths', 'common'];

            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // All nested paths under 'common' should be retranslated
            expect(itContent).toContain('[it] Save');
            expect(itContent).toContain('[it] Cancel');
            expect(itContent).toContain('[it] Deep value');

            // Other paths should remain unchanged from existing translations
            expect(itContent).toContain('[it] Hello (existing)');
            expect(itContent).toContain('[it] An error occurred (existing)');

            // Old translations should be replaced
            expect(itContent).not.toContain('[it] Save (existing)');
            expect(itContent).not.toContain('[it] Cancel (existing)');
            expect(itContent).not.toContain('[it] Deep value (existing)');

            expect(translateSpy).toHaveBeenCalledTimes(3);
            expect(translateSpy).toHaveBeenCalledWith('it', 'Save', undefined, expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('it', 'Cancel', undefined, expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('it', 'Deep value', undefined, expect.anything());
        });

        it('ignores --compare-ref when --paths is provided', async () => {
            const strings = {
                greeting: 'Hello',
                common: {
                    save: 'Save',
                },
            };
            await setMockEn(strings);

            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = ${JSON.stringify(strings)};
                export default strings;
            `),
                'utf8',
            );

            // Create existing Italian translation file
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    greeting: '[it] Hello (existing)',
                    common: {
                        save: '[it] Save (existing)',
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            // Override process.argv to specify both paths and compare-ref
            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--paths', 'common.save', '--compare-ref', 'main'];

            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Only the specified path should be retranslated
            expect(itContent).toContain('[it] Save');

            // Other paths should remain unchanged
            expect(itContent).toContain('[it] Hello (existing)');

            // Old translation should be replaced
            expect(itContent).not.toContain('[it] Save (existing)');

            expect(translateSpy).toHaveBeenCalledTimes(1);
            expect(translateSpy).toHaveBeenCalledWith('it', 'Save', undefined, expect.anything());
        });

        it('throws error when target file does not exist for --paths', async () => {
            const strings = {
                greeting: 'Hello',
                common: {
                    save: 'Save',
                },
            };
            await setMockEn(strings);

            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = ${JSON.stringify(strings)};
                export default strings;
            `),
                'utf8',
            );

            // Don't create IT_PATH - this should cause an error

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--paths', 'common.save'];

            await expect(generateTranslations()).rejects.toThrow('Target file');
        });

        it('throws error for invalid paths', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    greeting: 'Hello',
                    common: {
                        save: 'Save',
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            // Override process.argv to specify a non-existent path
            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--paths', 'nonexistent.path'];

            // Expect the script to throw an error during CLI parsing
            await generateTranslations();
            expect(consoleErrorSpy).toHaveBeenCalledWith('Invalid value for --paths: found the following invalid paths: ["nonexistent.path"]');
            expect(processExitSpy).toHaveBeenCalledWith(1);
        });

        it('validates paths against actual translation structure', async () => {
            const strings = {
                greeting: 'Hello',
                common: {
                    save: 'Save',
                },
                errors: {
                    generic: 'An error occurred',
                },
            };
            await setMockEn(strings);

            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = ${JSON.stringify(strings)};
                export default strings;
            `),
                'utf8',
            );

            // Create existing Italian translation file
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    greeting: '[it] Hello (existing)',
                    common: {
                        save: '[it] Save (existing)',
                    },
                    errors: {
                        generic: '[it] An error occurred (existing)',
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            // Test that valid paths work
            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--paths', 'greeting,common.save'];

            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Should translate the specified paths
            expect(itContent).toContain('[it] Hello');
            expect(itContent).toContain('[it] Save');

            // Should not translate other paths - should preserve existing translations
            expect(itContent).toContain('[it] An error occurred (existing)');

            // Should not contain fresh translations of unspecified paths
            expect(itContent).not.toContain('[it] Cancel'); // This path doesn't exist, so shouldn't be added

            expect(translateSpy).toHaveBeenCalledTimes(2);
        });

        it('should preserve existing translations for paths not specified in --paths', async () => {
            const strings = {
                greeting: 'Hello',
                farewell: 'Goodbye',
                common: {
                    save: 'Save',
                    cancel: 'Cancel',
                },
                errors: {
                    generic: 'An error occurred',
                    network: 'Network error',
                },
                simpleTemplate: (name: string) => `Welcome ${name} to our app`,
            };
            await setMockEn(strings);

            // Create English source file
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = ${JSON.stringify(strings)};
                export default strings;
            `),
                'utf8',
            );

            // Create an existing Italian translation file with all strings already translated
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    greeting: '[it] Hello (existing)',
                    farewell: '[it] Goodbye (existing)',
                    common: {
                        save: '[it] Save (existing)',
                        cancel: '[it] Cancel (existing)',
                    },
                    errors: {
                        generic: '[it] An error occurred (existing)',
                        network: '[it] Network error (existing)',
                    },
                    // eslint-disable-next-line no-template-curly-in-string
                    simpleTemplate: (name: string) => \`[it] Welcome \${name} to our app (existing)\`,
                };
                export default strings;
            `),
                'utf8',
            );

            // Only retranslate specific paths - the bug is that existing translations get lost
            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--paths', 'common.save,errors.generic'];

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Specified paths should be retranslated (lose the "(existing)" suffix)
            expect(itContent).toContain('[it] Save');
            expect(itContent).toContain('[it] An error occurred');
            expect(itContent).not.toContain('[it] Save (existing)');
            expect(itContent).not.toContain('[it] An error occurred (existing)');

            // BUG: Existing translations for paths NOT in filter should be preserved
            expect(itContent).toContain('[it] Hello (existing)');
            expect(itContent).toContain('[it] Goodbye (existing)');
            expect(itContent).toContain('[it] Cancel (existing)');
            expect(itContent).toContain('[it] Network error (existing)');
            // eslint-disable-next-line no-template-curly-in-string
            expect(itContent).toContain('[it] Welcome ${name} to our app (existing)');

            // Should NOT contain English versions (which would indicate the bug)
            expect(itContent).not.toContain("greeting: 'Hello'");
            expect(itContent).not.toContain("farewell: 'Goodbye'");
            expect(itContent).not.toContain("cancel: 'Cancel'");
            expect(itContent).not.toContain("network: 'Network error'");
        });

        it('handles incremental translation with multiple target languages', async () => {
            // Create English source
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                    import CONST from '@src/CONST';

                    const strings = {
                        greeting: 'Hello',
                        farewell: 'Goodbye',
                        common: {
                            save: 'Save',
                            cancel: 'Cancel',
                        },
                        newKey: 'New value!',
                    };
                    export default strings;
                `),
                'utf8',
            );

            // Create existing Italian translation
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                    import type en from './en';

                    const strings = {
                        greeting: '[it] Hello',
                        farewell: '[it] Goodbye',
                        common: {
                            save: '[it] Save',
                            cancel: '[it] Cancel',
                        },
                    };
                    export default strings;
                `),
                'utf8',
            );

            // Create existing French translation
            const FR_PATH = path.join(LANGUAGES_DIR, 'fr.ts');
            fs.writeFileSync(
                FR_PATH,
                Str.dedent(`
                    import type en from './en';

                    const strings = {
                        greeting: '[fr] Hello',
                        farewell: '[fr] Goodbye',
                        common: {
                            save: '[fr] Save',
                            cancel: '[fr] Cancel',
                        },
                    };
                    export default strings;
                `),
                'utf8',
            );

            // Mock Git.diff to show one new string added
            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set([10]), // Line with newKey
                        removedLines: new Set(),
                        modifiedLines: new Set(),
                    },
                ],
                hasChanges: true,
            });

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it,fr', '--compare-ref', 'main'];

            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();

            const itContent = fs.readFileSync(IT_PATH, 'utf8');
            const frContent = fs.readFileSync(FR_PATH, 'utf8');

            // Both files should preserve existing translations
            expect(itContent).toContain('[it] Hello');
            expect(itContent).toContain('[it] Goodbye');
            expect(itContent).toContain('[it] Save');
            expect(itContent).toContain('[it] Cancel');

            expect(frContent).toContain('[fr] Hello');
            expect(frContent).toContain('[fr] Goodbye');
            expect(frContent).toContain('[fr] Save');
            expect(frContent).toContain('[fr] Cancel');

            // Both should have the new translation
            expect(itContent).toContain('[it] New value!');
            expect(frContent).toContain('[fr] New value!');

            // Only the new string should have been translated
            expect(translateSpy).toHaveBeenCalledTimes(2); // Once for IT, once for FR
            expect(translateSpy).toHaveBeenCalledWith('it', 'New value!', undefined, expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('fr', 'New value!', undefined, expect.anything());
        });

        it('validates compare-ref is a valid git reference', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    greeting: 'Hello',
                };
                export default strings;
            `),
                'utf8',
            );

            // Test with invalid git reference
            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'invalid-ref-that-does-not-exist'];

            // Expect the script to throw an error during CLI parsing
            await generateTranslations();
            expect(consoleErrorSpy).toHaveBeenCalledWith(
                'Invalid value for --compare-ref: Invalid git reference: "invalid-ref-that-does-not-exist". Please provide a valid branch, tag, or commit hash.',
            );
            expect(processExitSpy).toHaveBeenCalledWith(1);
        });

        it('handles complex nested templates and ternaries with git diff', async () => {
            // Create English source with complex nested expressions
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    deepTemplate: (user: User, settings: Settings) => \`\${user.isAdmin ? 
                        \`Admin \${user.name}: \${settings.theme === 'dark' ? 'Dark mode' : 'Light mode'}\` : 
                        \`User \${user.name ?? 'Unknown'}: \${settings.notifications ? 'Notifications on' : 'Silent'}\`
                    } - \${settings.language || 'English'}\`,
                    unchanged: 'Keep this'
                };
                export default strings;
            `),
                'utf8',
            );

            // Create existing translation
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    deepTemplate: (user: User, settings: Settings) => \`[it] Old complex template\`,
                    unchanged: '[it] Keep this (existing)'
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock git diff showing template changes
            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set([2, 3, 4]), // Lines in the complex template
                        removedLines: new Set(),
                        modifiedLines: new Set(),
                    },
                ],
                hasChanges: true,
            });

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--locales', 'it', '--compare-ref', 'main'];

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Should preserve unchanged string
            expect(itContent).toContain('[it] Keep this (existing)');

            // Should retranslate complex template - check for key parts rather than exact formatting
            expect(itContent).toContain('deepTemplate: (user: User, settings: Settings) =>');
            expect(itContent).toContain('[it] Admin');
            expect(itContent).toContain('[it] Dark mode');
            expect(itContent).toContain('[it] Light mode');
            expect(itContent).toContain('[it] User');
            expect(itContent).toContain('[it] Unknown');
            expect(itContent).toContain('[it] Notifications on');
            expect(itContent).toContain('[it] Silent');
            expect(itContent).toContain('[it] English');
            expect(itContent).toContain('user.isAdmin');
            // eslint-disable-next-line no-template-curly-in-string
            expect(itContent).toContain('${user.name}');
            expect(itContent).toContain("settings.theme === 'dark'");
            expect(itContent).not.toContain('[it] Old complex template');
        });

        it('leaves the target unchanged when the compiler cannot parse the base revision', async () => {
            // Given an incremental translation with a deleted key, locating that key requires parsing the base revision.
            const oldEnglish = "const strings = {\n    removed: 'Old',\n    keep: 'Keep',\n};\nexport default strings;";
            const existingItalian = "const strings = {\n    removed: '[it] Old',\n    keep: '[it] Keep',\n};\nexport default strings;";
            fs.writeFileSync(EN_PATH, "const strings = {\n    keep: 'Keep',\n};\nexport default strings;", 'utf8');
            fs.writeFileSync(IT_PATH, existingItalian, 'utf8');
            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [{filePath: 'src/languages/en.ts', diffType: 'modified', hunks: [], addedLines: new Set(), removedLines: new Set([2]), modifiedLines: new Set()}],
                hasChanges: true,
            });
            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--locales', 'it', '--compare-ref', 'main'];

            // When the compiler fails to parse the base revision, the updated English source has already parsed successfully.
            const createSourceFileSpy = jest.spyOn(TsrsApi.prototype, 'createSourceFile');
            mockShow.mockImplementationOnce(() => {
                createSourceFileSpy.mockRejectedValueOnce(new Error('API server connection lost'));
                return oldEnglish;
            });

            try {
                // Then generation fails before rewriting the existing translation with incomplete removal information.
                await expect(generateTranslations()).rejects.toThrow('API server connection lost');
                expect(fs.readFileSync(IT_PATH, 'utf8')).toBe(existingItalian);
            } finally {
                createSourceFileSpy.mockRestore();
            }
        });

        it('handles path removal with nested object cleanup', async () => {
            // Create English source with some sections removed
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    keep: {
                        this: 'Keep this section'
                    },
                    modify: {
                        update: 'Updated value'
                    }
                };
                export default strings;
            `),
                'utf8',
            );

            // Create existing translation with extra sections that will be removed
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    keep: {
                        this: '[it] Keep this section (existing)'
                    },
                    modify: {
                        update: '[it] Updated value (old)',
                        remove: '[it] Will be removed'
                    },
                    deleteEntire: {
                        gone: '[it] Entire section removed',
                        alsoGone: '[it] Also removed'
                    }
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock git diff showing modifications and removals
            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set([6]), // Line with updated value
                        removedLines: new Set([7, 9, 10, 11, 12]), // Lines where sections were removed
                        modifiedLines: new Set(),
                    },
                ],
                hasChanges: true,
            });

            // Mock git show to return the old version of en.ts with the removed sections
            mockShow.mockReturnValue(
                Str.dedent(`
                const strings = {
                    keep: {
                        this: 'Keep this section'
                    },
                    modify: {
                        update: 'Old value',
                        remove: 'Will be removed'
                    },
                    deleteEntire: {
                        gone: 'Entire section removed',
                        alsoGone: 'Also removed'
                    }
                };
                export default strings;
            `),
            );

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--locales', 'it', '--compare-ref', 'main'];

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Should preserve unchanged sections
            expect(itContent).toContain('[it] Keep this section (existing)');

            // Should retranslate modified paths
            expect(itContent).toContain('[it] Updated value');
            expect(itContent).not.toContain('[it] Updated value (old)');

            // Should remove deleted paths and clean up empty parent objects
            expect(itContent).not.toContain('remove');
            expect(itContent).not.toContain('deleteEntire');
            expect(itContent).not.toContain('gone');
            expect(itContent).not.toContain('alsoGone');
        });

        it('handles adding new nested sections with --compare-ref', async () => {
            // Create English source with a completely new nested section
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    existingSection: {
                        keep: 'Keep this existing translation',
                    },
                    // New nested section that doesn't exist in target file yet
                    manualTest: {
                        simple: 'Save',
                        templateSimple: (name: string) => \`Hello \${name}\`,
                        deepTemplate: (user: {name?: string; isAdmin: boolean}, settings: {theme: 'dark' | 'light'}) =>
                            \`\${user.isAdmin ? \`Admin \${user.name}: \${settings.theme === 'dark' ? 'Dark mode' : 'Light mode'}\` : \`User \${user.name ?? 'Unknown'}\`}\`,
                        typed: (n: number): string => 'Typed output',
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            // Create existing Italian translation WITHOUT the manualTest section
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    existingSection: {
                        keep: '[it] Keep this existing translation',
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock Git.diff to show the new nested section was added
            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set([6, 7, 8, 9, 10, 11, 12]), // Lines with the new manualTest section
                        removedLines: new Set(),
                        modifiedLines: new Set(),
                    },
                ],
                hasChanges: true,
            });

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'main'];
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Should preserve existing translations
            expect(itContent).toContain('[it] Keep this existing translation');

            // BUG: Should add the new nested translations, but currently they are missing
            expect(itContent).toContain('manualTest: {');
            expect(itContent).toContain('[it] Save');
            // eslint-disable-next-line no-template-curly-in-string
            expect(itContent).toContain('[it] Hello ${name}');
            expect(itContent).toContain('[it] Admin');
            expect(itContent).toContain('[it] Dark mode');
            expect(itContent).toContain('[it] Light mode');
            expect(itContent).toContain('[it] User');
            expect(itContent).toContain('[it] Unknown');
            expect(itContent).toContain('[it] Typed output');

            // Should translate the new strings
            expect(translateSpy).toHaveBeenCalledWith('it', 'Save', undefined, expect.anything());
            // eslint-disable-next-line no-template-curly-in-string
            expect(translateSpy).toHaveBeenCalledWith('it', 'Hello ${name}', undefined, expect.anything());
            expect(translateSpy).toHaveBeenCalledWith('it', 'Typed output', undefined, expect.anything());
        });

        it('handles adding new properties to existing nested structures with --compare-ref', async () => {
            // Create English source with existing nested structure and a new property added to it
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    existingSection: {
                        keep: 'Keep this existing translation',
                    },
                    some: {
                        nested: {
                            existingProp: 'Existing nested value',
                            newPath: 'New value added to existing nested structure',
                        },
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            // Create existing Italian translation with the nested structure but WITHOUT the new property
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    existingSection: {
                        keep: '[it] Keep this existing translation',
                    },
                    some: {
                        nested: {
                            existingProp: '[it] Existing nested value',
                        },
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock Git.diff to show only the new property was added
            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set([8]), // Line with the new property
                        removedLines: new Set(),
                        modifiedLines: new Set(),
                    },
                ],
                hasChanges: true,
            });

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'main'];
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Should preserve all existing translations
            expect(itContent).toContain('[it] Keep this existing translation');
            expect(itContent).toContain('[it] Existing nested value');

            // Should add the new property to the existing nested structure
            expect(itContent).toContain('some: {');
            expect(itContent).toContain('nested: {');
            expect(itContent).toContain("existingProp: '[it] Existing nested value'");
            expect(itContent).toContain("newPath: '[it] New value added to existing nested structure'");

            // Should only translate the new string
            expect(translateSpy).toHaveBeenCalledTimes(1);
            expect(translateSpy).toHaveBeenCalledWith('it', 'New value added to existing nested structure', undefined, expect.anything());
        });

        it('preserves the function wrapper when adding a plural translation key with --compare-ref', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    existingSection: {
                        keep: 'Keep this existing translation',
                    },
                    codingRules: ({sourcePolicyName}: {sourcePolicyName: string}) => ({
                        one: \`copied 1 merchant rule from \${sourcePolicyName}\`,
                        other: (count: number) => \`copied \${count} merchant rules from \${sourcePolicyName}\`,
                    }),
                };
                export default strings;
            `),
                'utf8',
            );

            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    existingSection: {
                        keep: '[it] Keep this existing translation',
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set([5, 6, 7, 8]),
                        removedLines: new Set(),
                        modifiedLines: new Set(),
                    },
                ],
                hasChanges: true,
            });

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'main'];
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            expect(itContent).toContain('[it] Keep this existing translation');
            expect(itContent).toContain('codingRules: ({sourcePolicyName}: {sourcePolicyName: string}) => ({');
            // eslint-disable-next-line no-template-curly-in-string
            expect(itContent).toContain('[it] copied 1 merchant rule from ${sourcePolicyName}');
            // eslint-disable-next-line no-template-curly-in-string
            expect(itContent).toContain('[it] copied ${count} merchant rules from ${sourcePolicyName}');

            expect(translateSpy).toHaveBeenCalledTimes(2);
            // eslint-disable-next-line no-template-curly-in-string
            expect(translateSpy).toHaveBeenCalledWith('it', 'copied 1 merchant rule from ${sourcePolicyName}', undefined, expect.anything());
            // eslint-disable-next-line no-template-curly-in-string
            expect(translateSpy).toHaveBeenCalledWith('it', 'copied ${count} merchant rules from ${sourcePolicyName}', undefined, expect.anything());
        });

        it('preserves the function wrapper when modifying a plural translation key with --compare-ref', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    codingRules: ({sourcePolicyName}: {sourcePolicyName: string}) => ({
                        one: \`copied 1 merchant rule from \${sourcePolicyName}\`,
                        other: (count: number) => \`copied \${count} merchant rules from \${sourcePolicyName}\`,
                    }),
                };
                export default strings;
            `),
                'utf8',
            );

            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    codingRules: ({sourcePolicyName}: {sourcePolicyName: string}) => ({
                        one: \`[it] copied 1 rule from \${sourcePolicyName}\`,
                        other: (count: number) => \`[it] copied \${count} rules from \${sourcePolicyName}\`,
                    }),
                };
                export default strings;
            `),
                'utf8',
            );

            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set(),
                        removedLines: new Set(),
                        modifiedLines: new Set([3, 4]),
                    },
                ],
                hasChanges: true,
            });

            mockShow.mockReturnValue(
                Str.dedent(`
                const strings = {
                    codingRules: ({sourcePolicyName}: {sourcePolicyName: string}) => ({
                        one: \`copied 1 rule from \${sourcePolicyName}\`,
                        other: (count: number) => \`copied \${count} rules from \${sourcePolicyName}\`,
                    }),
                };
                export default strings;
            `),
            );

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'main'];
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            expect(itContent).toContain('codingRules: ({sourcePolicyName}: {sourcePolicyName: string}) => ({');
            // eslint-disable-next-line no-template-curly-in-string
            expect(itContent).toContain('[it] copied 1 merchant rule from ${sourcePolicyName}');
            // eslint-disable-next-line no-template-curly-in-string
            expect(itContent).toContain('[it] copied ${count} merchant rules from ${sourcePolicyName}');
            expect(itContent).not.toContain('[it] copied 1 rule from');

            expect(translateSpy).toHaveBeenCalledTimes(2);
        });

        it('does not retranslate a sibling key that only shares a prefix with a changed function key', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    iou: {
                        deleteReport: 'Delete report',
                        deleteReportConfirmation: () => ({
                            one: 'Are you sure you want to delete this report?',
                            other: (count: number) => \`Are you sure you want to delete these \${count} reports?\`,
                        }),
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    iou: {
                        deleteReport: '[it] Delete report',
                        deleteReportConfirmation: () => ({
                            one: '[it] Are you sure you want to delete this report?',
                            other: (count: number) => \`[it] Are you sure you want to delete these \${count} reports?\`,
                        }),
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set(),
                        removedLines: new Set(),
                        modifiedLines: new Set([3]),
                    },
                ],
                hasChanges: true,
            });

            mockShow.mockReturnValue(
                Str.dedent(`
                const strings = {
                    iou: {
                        deleteReport: 'Remove report',
                        deleteReportConfirmation: () => ({
                            one: 'Are you sure you want to delete this report?',
                            other: (count: number) => \`Are you sure you want to delete these \${count} reports?\`,
                        }),
                    },
                };
                export default strings;
            `),
            );

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'main'];
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();

            expect(translateSpy).toHaveBeenCalledTimes(1);
            expect(translateSpy).toHaveBeenCalledWith('it', 'Delete report', undefined, expect.anything());
            expect(translateSpy).not.toHaveBeenCalledWith('it', 'Are you sure you want to delete this report?', undefined, expect.anything());
            // eslint-disable-next-line no-template-curly-in-string
            expect(translateSpy).not.toHaveBeenCalledWith('it', 'Are you sure you want to delete these ${count} reports?', undefined, expect.anything());
        });

        it('handles modifying existing string values with --compare-ref', async () => {
            // Create English source with a modified string value
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    testDrive: {
                        modal: {
                            helpText: 'Skip it if you dare',
                        },
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            // Create existing Italian translation with the old value
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    testDrive: {
                        modal: {
                            helpText: '[it] Skip',
                        },
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock Git.diff to show the string was modified
            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set(),
                        removedLines: new Set(),
                        modifiedLines: new Set([4]), // Line with the modified string
                    },
                ],
                hasChanges: true,
            });

            // Mock Git.show to return the old version of en.ts
            mockShow.mockReturnValue(
                Str.dedent(`
                const strings = {
                    testDrive: {
                        modal: {
                            helpText: 'Skip',
                        },
                    },
                };
                export default strings;
            `),
            );

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'main'];
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Should update the modified string
            expect(itContent).toContain('[it] Skip it if you dare');
            // The old translation should be replaced, not preserved
            expect(itContent).not.toContain("helpText: '[it] Skip',");

            // Should translate the modified string
            expect(translateSpy).toHaveBeenCalledTimes(1);
            expect(translateSpy).toHaveBeenCalledWith('it', 'Skip it if you dare', undefined, expect.anything());
        });

        it('should handle string concatenation expressions', async () => {
            const strings = {
                onboarding: {
                    tasks: {
                        inviteTeamTask: {
                            title: 'Simple title',
                            description: 'First part & Second part',
                        },
                    },
                },
            };
            await setMockEn(strings);

            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    onboarding: {
                        tasks: {
                            inviteTeamTask: {
                                title: 'Simple title',
                                description: 'First part' + ' & ' + 'Second part',
                            },
                        },
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            // Create existing translation file
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    onboarding: {
                        tasks: {
                            inviteTeamTask: {
                                title: '[it] Simple title (old)',
                                description: '[it] First part & Second part (old)',
                            },
                        },
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--paths', 'onboarding.tasks.inviteTeamTask'];

            await generateTranslations();

            const result = fs.readFileSync(IT_PATH, 'utf8');

            // Both title and description should be translated
            expect(result).toContain('[it] Simple title');
            // Each part of the string concatenation should be translated individually
            expect(result).toContain('[it] First part');
            expect(result).toContain('[it] Second part');
        });

        it('should handle satisfies expressions in nested objects', async () => {
            const strings = {
                common: {
                    tasks: 'Tasks', // String value
                },
                onboarding: {
                    tasks: {
                        createWorkspaceTask: {
                            title: 'Create a workspace',
                            description: 'Create a workspace to get started',
                        },
                    },
                },
            };
            await setMockEn(strings);

            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = ${JSON.stringify(strings)};
                export default strings;
            `),
                'utf8',
            );

            // Create existing translation file with satisfies expression on nested object
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    common: {
                        tasks: '[it] Tasks',
                    },
                    onboarding: {
                        tasks: {
                            someOtherTask: {
                                title: '[it] Some other task',
                                description: '[it] Some other description',
                            },
                        } satisfies Record<string, {title: string; description: string}>,
                    },
                };
                export default strings;
            `),
                'utf8',
            );

            // Test targeting the specific nested path
            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--paths', 'onboarding.tasks.createWorkspaceTask'];

            // This currently throws an error but should succeed
            await generateTranslations();

            // Check that the new task was added within the satisfies expression
            const result = fs.readFileSync(IT_PATH, 'utf8');
            expect(result).toContain('createWorkspaceTask');
            expect(result).toContain('[it] Create a workspace');
            expect(result).toContain('satisfies Record<'); // Should preserve the satisfies expression
        });

        it('detects modifications when only a context annotation is added with --compare-ref', async () => {
            // Create English source with a context annotation on one translation
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    unchanged: 'This stays the same',
                    // @context as a verb, not a noun
                    pin: 'Pin',
                    alsoUnchanged: 'Also unchanged',
                };
                export default strings;
            `),
                'utf8',
            );

            // Create existing Italian translation without the context annotation
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    unchanged: '[it] This stays the same',
                    pin: '[it] Pin',
                    alsoUnchanged: '[it] Also unchanged',
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock git diff showing only the comment line was added (line 3)
            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set([3]), // Only the context comment line
                        removedLines: new Set(),
                        modifiedLines: new Set(),
                    },
                ],
                hasChanges: true,
            });

            // Mock Git.show to return the old version without the context annotation
            mockShow.mockReturnValue(
                Str.dedent(`
                const strings = {
                    unchanged: 'This stays the same',
                    pin: 'Pin',
                    alsoUnchanged: 'Also unchanged',
                };
                export default strings;
            `),
            );

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'main'];
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Should preserve unchanged translations
            expect(itContent).toContain('[it] This stays the same');
            expect(itContent).toContain('[it] Also unchanged');

            // BUG: The 'pin' translation should be retranslated with the new context
            // The translation should now include the context indicator
            expect(itContent).toContain('[it][ctx: as a verb, not a noun] Pin');

            // Should translate the string with the new context
            expect(translateSpy).toHaveBeenCalledTimes(1);
            expect(translateSpy).toHaveBeenCalledWith('it', 'Pin', 'as a verb, not a noun', expect.anything());
        });

        it('detects modifications when a context annotation is changed with --compare-ref', async () => {
            // Create English source with a modified context annotation
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    unchanged: 'This stays the same',
                    // @context as a verb, not a noun
                    pin: 'Pin',
                    alsoUnchanged: 'Also unchanged',
                };
                export default strings;
            `),
                'utf8',
            );

            // Create existing Italian translation with the old context
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    unchanged: '[it] This stays the same',
                    // @context original context
                    pin: '[it][ctx: original context] Pin',
                    alsoUnchanged: '[it] Also unchanged',
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock git diff showing the context comment line was modified
            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set([3]), // New context comment
                        removedLines: new Set([3]), // Old context comment on same line in old version
                        modifiedLines: new Set(),
                    },
                ],
                hasChanges: true,
            });

            // Mock Git.show to return the old version with different context
            mockShow.mockReturnValue(
                Str.dedent(`
                const strings = {
                    unchanged: 'This stays the same',
                    // @context original context
                    pin: 'Pin',
                    alsoUnchanged: 'Also unchanged',
                };
                export default strings;
            `),
            );

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'main'];
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Should preserve unchanged translations
            expect(itContent).toContain('[it] This stays the same');
            expect(itContent).toContain('[it] Also unchanged');

            // Should retranslate with new context
            expect(itContent).toContain('[it][ctx: as a verb, not a noun] Pin');
            expect(itContent).not.toContain('[it][ctx: original context] Pin');

            // Should translate the string with the new context
            expect(translateSpy).toHaveBeenCalledTimes(1);
            expect(translateSpy).toHaveBeenCalledWith('it', 'Pin', 'as a verb, not a noun', expect.anything());
        });

        it('detects modifications when a context annotation is removed with --compare-ref', async () => {
            // Update mockEn to match the test data
            const strings = {
                unchanged: 'This stays the same',
                pin: 'Pin',
                alsoUnchanged: 'Also unchanged',
            };
            await setMockEn(strings);

            // Create English source without context annotation
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    unchanged: 'This stays the same',
                    pin: 'Pin',
                    alsoUnchanged: 'Also unchanged',
                };
                export default strings;
            `),
                'utf8',
            );

            // Create existing Italian translation with context
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    unchanged: '[it] This stays the same',
                    // @context as a verb, not a noun
                    pin: '[it][ctx: as a verb, not a noun] Pin',
                    alsoUnchanged: '[it] Also unchanged',
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock git diff showing the context comment line was removed
            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set(),
                        removedLines: new Set([3]), // Context comment removed
                        modifiedLines: new Set(),
                    },
                ],
                hasChanges: true,
            });

            // Mock Git.show to return the old version with context
            mockShow.mockReturnValue(
                Str.dedent(`
                const strings = {
                    unchanged: 'This stays the same',
                    // @context as a verb, not a noun
                    pin: 'Pin',
                    alsoUnchanged: 'Also unchanged',
                };
                export default strings;
            `),
            );

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'main'];
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Should preserve unchanged translations
            expect(itContent).toContain('[it] This stays the same');
            expect(itContent).toContain('[it] Also unchanged');

            // Should retranslate without context (no context indicator in translation)
            expect(itContent).toContain("pin: '[it] Pin'");
            expect(itContent).not.toContain('[it][ctx: as a verb, not a noun] Pin');

            // Should translate the string without context
            expect(translateSpy).toHaveBeenCalledTimes(1);
            expect(translateSpy).toHaveBeenCalledWith('it', 'Pin', undefined, expect.anything());

            // The context comment should not be in the output
            expect(itContent).not.toContain('// @context as a verb, not a noun');
        });

        it('does NOT trigger retranslation when only a regular comment is added with --compare-ref', async () => {
            // Create English source with a regular comment
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    unchanged: 'This stays the same',
                    // This is just a regular comment
                    pin: 'Pin',
                    alsoUnchanged: 'Also unchanged',
                };
                export default strings;
            `),
                'utf8',
            );

            // Create existing Italian translation without any comment
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    unchanged: '[it] This stays the same',
                    pin: '[it] Pin (existing)',
                    alsoUnchanged: '[it] Also unchanged',
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock git diff showing only the regular comment line was added
            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set([3]), // Regular comment line
                        removedLines: new Set(),
                        modifiedLines: new Set(),
                    },
                ],
                hasChanges: true,
            });

            // Mock Git.show to return the old version without the comment
            mockShow.mockReturnValue(
                Str.dedent(`
                const strings = {
                    unchanged: 'This stays the same',
                    pin: 'Pin',
                    alsoUnchanged: 'Also unchanged',
                };
                export default strings;
            `),
            );

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'main'];
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Should preserve all existing translations unchanged
            expect(itContent).toContain('[it] This stays the same');
            expect(itContent).toContain('[it] Pin (existing)');
            expect(itContent).toContain('[it] Also unchanged');

            // Should NOT retranslate since it's just a regular comment
            expect(translateSpy).not.toHaveBeenCalled();
        });

        it('does NOT trigger retranslation when a regular comment is modified with --compare-ref', async () => {
            // Create English source with a modified regular comment
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    unchanged: 'This stays the same',
                    // TODO: update this translation later
                    pin: 'Pin',
                    alsoUnchanged: 'Also unchanged',
                };
                export default strings;
            `),
                'utf8',
            );

            // Create existing Italian translation with different regular comment
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                import type en from './en';

                const strings = {
                    unchanged: '[it] This stays the same',
                    // TODO: fix this
                    pin: '[it] Pin (existing)',
                    alsoUnchanged: '[it] Also unchanged',
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock git diff showing the regular comment was modified
            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set([3]), // Modified comment
                        removedLines: new Set([3]), // Old comment
                        modifiedLines: new Set(),
                    },
                ],
                hasChanges: true,
            });

            // Mock Git.show to return the old version with old comment
            mockShow.mockReturnValue(
                Str.dedent(`
                const strings = {
                    unchanged: 'This stays the same',
                    // TODO: fix this
                    pin: 'Pin',
                    alsoUnchanged: 'Also unchanged',
                };
                export default strings;
            `),
            );

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'main'];
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // Should preserve all existing translations unchanged
            expect(itContent).toContain('[it] This stays the same');
            expect(itContent).toContain('[it] Pin (existing)');
            expect(itContent).toContain('[it] Also unchanged');

            // Should NOT retranslate since it's just a regular comment change
            expect(translateSpy).not.toHaveBeenCalled();
        });

        it('works with multiline dedent template strings', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                import {Str} from 'expensify-common';

                const strings = {
                    codesLoseAccess: Str.dedent(\`
                        If you lose access to your authenticator app and don't have these codes, you'll lose access to your account.

                            1. Sometimes we have further indentation
                            2. With bulleted lists and such

                        Note: Setting up two-factor authentication will log you out of all other active sessions.
                    \`),
                };

                export default strings;
            `),
                'utf8',
            );

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            // The translated output should preserve the dedent structure with proper indentation on empty lines
            // The empty line between the two paragraphs should have the same indentation as the content lines
            const expectedFormat = `codesLoseAccess: Str.dedent(\`
        [it] If you lose access to your authenticator app and don't have these codes, you'll lose access to your account.

            1. Sometimes we have further indentation
            2. With bulleted lists and such

        Note: Setting up two-factor authentication will log you out of all other active sessions.
    \`),`;
            expect(itContent).toContain(expectedFormat);
        });

        it('works with simple template expressions in dedent calls', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                import {Str} from 'expensify-common';

                const strings = {
                    welcomeMessage: (name: string, company: string) =>
                        Str.dedent(\`
                            Welcome to \${company}, \${name}!

                            We're excited to have you here.
                        \`),
                };

                export default strings;
            `),
                'utf8',
            );

            await generateTranslations();
            const itContent = fs.readFileSync(IT_PATH, 'utf8');

            expect(itContent).toContain(`
    welcomeMessage: (name: string, company: string) =>
        Str.dedent(\`
            [it] Welcome to \${company}, \${name}!

            We're excited to have you here.
        \`),`);
        });

        it('does not retranslate unchanged nested properties when nearby properties are modified', async () => {
            // This test reproduces a bug where unchanged properties get incorrectly
            // flagged as changed when nearby properties are modified and cause line number shifts

            // OLD file (before changes) - line numbers before Str.dedent():
            // 1: const strings = {
            // 2:     prop1: 'First property',
            // 3:     prop2: 'Second property',
            // 4:     prop3: 'Third property',
            // 5: };
            // 6: export default strings;
            const oldEnContent = Str.dedent(`
                const strings = {
                    prop1: 'First property',
                    prop2: 'Second property',
                    prop3: 'Third property',
                };
                export default strings;
            `);

            // NEW file (after changes) - line numbers after Str.dedent():
            // 1: import {Str} from 'expensify-common';
            // 2: (empty line)
            // 3: const strings = {
            // 4:     prop1: Str.dedent(`
            // 5:         First property
            // 6:     `),
            // 7:     prop2: 'Second property',
            // 8:     prop3: 'Third property',
            // 9: };
            // 10: export default strings;
            //
            // Only prop1 was actually changed (single-line -> dedent multi-line)
            // prop2 and prop3 are unchanged, just shifted to new line numbers
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                    import {Str} from 'expensify-common';

                    const strings = {
                        prop1: Str.dedent(\`
                            First property
                        \`),
                        prop2: 'Second property',
                        prop3: 'Third property',
                    };
                    export default strings;
                `),
                'utf8',
            );

            // Existing Italian translation (all properties already translated)
            fs.writeFileSync(
                IT_PATH,
                Str.dedent(`
                    import {Str} from 'expensify-common';
                    import type en from './en';

                    const strings = {
                        prop1: '[it] First property',
                        prop2: '[it] Second property',
                        prop3: '[it] Third property',
                    };
                    export default strings;
                `),
                'utf8',
            );

            mockIsValidRef.mockReturnValue(true);
            mockDiff.mockReturnValue({
                files: [
                    {
                        filePath: 'src/languages/en.ts',
                        diffType: 'modified',
                        hunks: [],
                        addedLines: new Set([1, 2, 5, 6]), // Import, empty, dedent middle/end
                        removedLines: new Set([2]), // Old line 2: prop1: 'First property',
                        modifiedLines: new Set([4]), // NEW line 4 (dedent opening) paired with OLD line 2
                    },
                ],
                hasChanges: true,
            });

            mockShow.mockReturnValue(oldEnContent);

            process.argv = ['bun', 'generateTranslations.ts', '--dry-run', '--verbose', '--locales', 'it', '--compare-ref', 'main'];
            const translateSpy = jest.spyOn(Translator.prototype, 'translate');

            await generateTranslations();

            // Only prop1 should be translated (it actually changed)
            expect(translateSpy).toHaveBeenCalledWith('it', 'First property\n', undefined, expect.anything());

            // prop2 and prop3 should NOT be translated (they didn't change, just moved line numbers)
            // BUG: Due to the bug, these WILL be called, causing this test to FAIL
            expect(translateSpy).not.toHaveBeenCalledWith('it', 'Second property', undefined, expect.anything());
            expect(translateSpy).not.toHaveBeenCalledWith('it', 'Third property', undefined, expect.anything());

            // Verify only 1 translation was requested
            expect(translateSpy).toHaveBeenCalledTimes(1);
        });
    });

    describe('error summary', () => {
        let consoleLogSpy: Mock<typeof console.log>;

        beforeEach(() => {
            consoleLogSpy = jest.spyOn(console, 'log');
        });

        it('does not print error summary when there are no failures', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    greeting: 'Hello',
                };
                export default strings;
            `),
                'utf8',
            );

            await generateTranslations();

            // Should not print error summary header
            expect(consoleLogSpy).not.toHaveBeenCalledWith(expect.stringContaining('TRANSLATION ERRORS SUMMARY'));
        });

        it('prints error summary when there are failures', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    greeting: 'Hello',
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock getFailedTranslations to return failures
            const mockFailures = [
                {
                    text: 'Hello',
                    targetLang: 'it' as const,
                    error: 'Test error message',
                },
            ];
            jest.spyOn(DummyTranslator.prototype, 'getFailedTranslations').mockReturnValue(mockFailures);

            await generateTranslations();

            // Should print error summary header
            expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('TRANSLATION ERRORS SUMMARY'));
            // Should print failure count
            expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('1 translation(s) failed'));
        });

        it('displays locales in lowercase', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    greeting: 'Hello',
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock getFailedTranslations with uppercase locale
            const mockFailures = [{text: 'Hello', targetLang: 'it' as const, error: 'Test error'}];
            jest.spyOn(DummyTranslator.prototype, 'getFailedTranslations').mockReturnValue(mockFailures);

            await generateTranslations();

            // Should display locale in lowercase (as stored), not uppercase
            expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('📍 it (1 failure)'));
            expect(consoleLogSpy).not.toHaveBeenCalledWith(expect.stringContaining('📍 IT'));
        });

        it('displays the id (path) when present', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    greeting: 'Hello',
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock getFailedTranslations with id
            const mockFailures = [
                {
                    text: 'Hello',
                    targetLang: 'it' as const,
                    error: 'Test error',
                    id: 'common.greeting',
                },
            ];
            jest.spyOn(DummyTranslator.prototype, 'getFailedTranslations').mockReturnValue(mockFailures);

            await generateTranslations();

            // Should display the path
            expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('Path: common.greeting'));
        });

        it('does not display path line when id is not present', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    greeting: 'Hello',
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock getFailedTranslations without id
            const mockFailures = [{text: 'Hello', targetLang: 'it' as const, error: 'Test error'}];
            jest.spyOn(DummyTranslator.prototype, 'getFailedTranslations').mockReturnValue(mockFailures);

            await generateTranslations();

            // Should not display "Path:" line
            const pathCalls = consoleLogSpy.mock.calls.filter((call: unknown[]) => {
                const firstArg = call.at(0);
                return typeof firstArg === 'string' && firstArg.includes('Path:');
            });
            expect(pathCalls).toHaveLength(0);
        });

        it('groups failures by locale', async () => {
            fs.writeFileSync(
                EN_PATH,
                Str.dedent(`
                const strings = {
                    greeting: 'Hello',
                    farewell: 'Goodbye',
                    welcome: 'Welcome',
                };
                export default strings;
            `),
                'utf8',
            );

            // Mock getFailedTranslations with multiple locales
            const mockFailures = [
                {text: 'Hello', targetLang: 'it' as const, error: 'Error 1'},
                {text: 'Goodbye', targetLang: 'it' as const, error: 'Error 2'},
                {text: 'Welcome', targetLang: 'fr' as const, error: 'Error 3'},
            ];
            jest.spyOn(DummyTranslator.prototype, 'getFailedTranslations').mockReturnValue(mockFailures);

            await generateTranslations();

            // Should group by locale with correct counts
            expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('📍 it (2 failures)'));
            expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('📍 fr (1 failure)'));
            // Should show total count
            expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('Total failures: 3'));
        });
    });
});
