import type {Rule} from 'eslint';

import {Linter, RuleTester} from 'eslint';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parser as tsParser} from 'typescript-eslint';

type LocalRuleModule = Rule.RuleModule & {
    name: string;
};

function isLocalRuleModule(ruleModule: unknown): ruleModule is LocalRuleModule {
    if (typeof ruleModule !== 'object' || ruleModule === null) {
        return false;
    }

    const ruleName: unknown = Reflect.get(ruleModule, 'name');
    const create: unknown = Reflect.get(ruleModule, 'create');
    const meta: unknown = Reflect.get(ruleModule, 'meta');

    return typeof ruleName === 'string' && typeof create === 'function' && typeof meta === 'object' && meta !== null;
}

const ruleModule: unknown = require('../../eslint-plugin-local-rules/require-platform-contract');

if (!isLocalRuleModule(ruleModule)) {
    throw new TypeError('Expected require-platform-contract to export an ESLint rule module.');
}

// The rule finds a module's platform variants and its contract by listing the directory, so the cases need real files.
// Only the names matter: the code under test comes from each case.
const fixturesRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'require-platform-contract-'));
const FIXTURE_FILES = [
    'typed/index.ts',
    'typed/index.native.ts',
    'typed/index.ios.ts',
    'typed/types.ts',
    'folderContract/index.tsx',
    'folderContract/index.native.tsx',
    'folderContract/types/index.ts',
    'Banner/index.tsx',
    'Banner/index.native.tsx',
    'Banner/types.ts',
    'missing/index.ts',
    'missing/index.native.ts',
    'basename/useWebCamera.ts',
    'basename/useWebCamera.native.ts',
    'basename/useWebCamera.types.ts',
    'basename/types.ts',
    'basenameMissing/useFoo.ts',
    'basenameMissing/useFoo.ios.ts',
    'basenameMissing/useFoo.android.ts',
    'directoryTypes/getImageResolution.ts',
    'directoryTypes/getImageResolution.native.ts',
    'directoryTypes/types.ts',
    'directoryTypes/index.ts',
    'directoryTypes/index.native.ts',
    'constants/index.ts',
    'constants/index.android.ts',
    'sideEffect/index.ts',
    'sideEffect/index.native.ts',
    'webOnly/useResize.web.ts',
    'shared/index.ts',
    'addedLater/index.ts',
    '__mocks__/index.ts',
    '__mocks__/index.native.ts',
];
for (const file of FIXTURE_FILES) {
    const filePath = path.join(fixturesRoot, file);
    fs.mkdirSync(path.dirname(filePath), {recursive: true});
    fs.writeFileSync(filePath, '');
}

afterAll(() => {
    fs.rmSync(fixturesRoot, {recursive: true, force: true});
});

const fixture = (file: string) => path.join(fixturesRoot, file);

const languageOptions: Linter.LanguageOptions = {
    ecmaVersion: 2022,
    sourceType: 'module',
    parser: tsParser,
    parserOptions: {
        ecmaFeatures: {
            jsx: true,
        },
    },
};
const ruleTester = new RuleTester({languageOptions});

describe('require-platform-contract', () => {
    ruleTester.run(ruleModule.name, ruleModule, {
        valid: [
            {
                // Given a component whose props parameter uses the contract, When linted, Then it passes, since callers get the same props on every platform
                code: "import type Props from './types'; function Component({title}: Props) { return null; } export default Component;",
                filename: fixture('typed/index.native.ts'),
            },
            {
                // Given a module object annotated with the contract type, When linted, Then it passes, since the annotation checks every member
                code: "import type {Greeting} from './types'; const greeting: Greeting = {getHello: () => ''}; export default greeting;",
                filename: fixture('typed/index.ts'),
            },
            {
                // Given named exports that are each annotated with a contract type, When linted, Then it passes, since named exports resolve per platform like the default one
                code: "import type {IsMobile, IsSafari} from './types'; const isMobile: IsMobile = () => false; const isSafari: IsSafari = () => false; export {isMobile, isSafari};",
                filename: fixture('typed/index.ts'),
            },
            {
                // Given a native no-op typed through an overload signature, When linted, Then it passes, since callers see the contract
                code: "import type {ReactNode} from 'react'; import type Props from './types'; function Component(props: Props): ReactNode; function Component() { return null; } export default Component;",
                filename: fixture('typed/index.native.ts'),
            },
            {
                // Given an overload and an implementation that both take the contract, When linted, Then it passes, since callers and the code that runs agree
                code: "import type {ReactNode} from 'react'; import type Props from './types'; function Component(props: Props): ReactNode; function Component({title}: Props) { return null; } export default Component;",
                filename: fixture('typed/index.native.ts'),
            },
            {
                // Given types exported with inline `type` specifiers, When linted, Then it passes, since types don't exist at runtime
                code: "import type Props from './types'; import {type Ref} from 'react'; interface Options { animated: boolean } function Component(props: Props) { return null; } export {type Options, type Ref}; export default Component;",
                filename: fixture('typed/index.ts'),
            },
            {
                // Given a typed component wrapped in memo, When linted, Then it passes, since the wrapped component is checked
                code: "import React from 'react'; import type Props from './types'; function Component({title}: Props) { return null; } export default React.memo(Component);",
                filename: fixture('typed/index.native.ts'),
            },
            {
                // Given a basename module typed with the directory's `types.ts`, When linted, Then it passes even though `index` is split too, since the contract doesn't have to be the module's own
                code: "import type {GetImageResolution} from './types'; const getImageResolution: GetImageResolution = () => Promise.resolve({width: 0, height: 0}); export default getImageResolution;",
                filename: fixture('directoryTypes/getImageResolution.native.ts'),
            },
            {
                // Given a basename module typed with its `<name>.types.ts` contract, When linted, Then it passes, since that file is the module's own contract
                code: "import type UseWebCamera from './useWebCamera.types'; const useWebCamera: UseWebCamera = () => undefined; export default useWebCamera;",
                filename: fixture('basename/useWebCamera.native.ts'),
            },
            {
                // Given an anonymous default component in a module named like a component, When linted, Then it passes, since the module name marks it as one
                code: "import type Props from './types'; export default function ({title}: Props) { return null; }",
                filename: fixture('Banner/index.native.tsx'),
            },
            {
                // Given a component wrapped in memo whose inner function has no name, When linted, Then it passes, since memo marks it as a component
                code: "import {memo} from 'react'; import type Props from './types'; export default memo(({title}: Props) => null);",
                filename: fixture('typed/index.native.ts'),
            },
            {
                // Given a platform file that only exports a constant and has no contract, When linted, Then it passes, since a literal can't drift
                code: 'export default true;',
                filename: fixture('constants/index.android.ts'),
            },
            {
                // Given a platform file that only exports constant objects, When linted, Then it passes for the same reason
                code: "const styles = {overflow: 'hidden', zIndex: CONST.Z_INDEX.TOP}; export default styles; export const LIMIT = 3;",
                filename: fixture('constants/index.ts'),
            },
            {
                // Given a platform file with no exports, When linted, Then it passes, since there is nothing for callers to use
                code: "import './setup'; registerTask();",
                filename: fixture('sideEffect/index.native.ts'),
            },
            {
                // Given a lone `.web` file with no sibling, When linted, Then it passes, since only web files can import it
                code: 'export default function useResize() {}',
                filename: fixture('webOnly/useResize.web.ts'),
            },
            {
                // Given a file with no platform variants, When linted, Then it passes, since every platform resolves to the same file
                code: 'export default function getValue() { return 1; }',
                filename: fixture('shared/index.ts'),
            },
            {
                // Given a Jest mock next to platform variants, When linted, Then it passes, since mocks aren't part of the module
                code: 'export default function mock() {}',
                filename: fixture('__mocks__/index.native.ts'),
            },
            {
                // Given type-only exports next to a typed default export, When linted, Then it passes, since types don't exist at runtime
                code: "import type Props from './types'; function Component(props: Props) { return null; } export type {Props}; export default Component;",
                filename: fixture('typed/index.ts'),
            },
            {
                // Given a component typed through forwardRef's type arguments, When linted, Then it passes, since they type the props
                code: "import {forwardRef} from 'react'; import type Props from './types'; export default forwardRef<HTMLDivElement, Props>((props, ref) => null);",
                filename: fixture('typed/index.ts'),
            },
            {
                // Given a contract kept in a `types/` folder, When linted, Then it passes, since `./types` resolves to its index
                code: "import type Props from './types'; function Component({title}: Props) { return null; } export default Component;",
                filename: fixture('folderContract/index.native.tsx'),
            },
            {
                // Given a class implementing the contract, When linted, Then it passes, since `implements` checks every member
                code: "import type {Api} from './types'; export default class Impl implements Api { start() {} }",
                filename: fixture('typed/index.ts'),
            },
            {
                // Given a class component whose props type argument is the contract, When linted, Then it passes, since that argument types its props
                code: "import React from 'react'; import type Props from './types'; export default class Banner extends React.Component<Props> { render() { return null; } }",
                filename: fixture('typed/index.native.ts'),
            },
            {
                // Given a value re-exported from the contract itself, When linted, Then it passes, since every platform file shares it
                code: "export {getValue} from './types'; export * from './types';",
                filename: fixture('typed/index.native.ts'),
            },
            {
                // Given an `as const` array and an enum in a module with no contract, When linted, Then they pass as constants
                code: "export default ['light', 'dark'] as const; export enum Mode {Light, Dark}",
                filename: fixture('constants/index.ts'),
            },
            {
                // Given an interface as the only default export, When linted, Then it passes, since interfaces don't exist at runtime
                code: 'export default interface Options { animated: boolean }',
                filename: fixture('typed/index.ts'),
            },
        ],
        invalid: [
            {
                // Given a stub cast to a shape with no contract, When linted, Then it is reported, since a cast claims a shape the value doesn't have
                code: 'export default {} as unknown as {start: () => void};',
                filename: fixture('missing/index.native.ts'),
                errors: [{messageId: 'missingContract', data: {file: 'index.native.ts', exportName: 'default', expected: '`types.ts`'}}],
            },
            {
                // Given a constant in a module that has a contract, When linted, Then it is reported, since another platform file may export a function there
                code: 'export default false;',
                filename: fixture('typed/index.native.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given everything re-exported from a library, When linted, Then it is reported, since the library's exports aren't the contract
                code: "export * from 'lottie-react-native';",
                filename: fixture('typed/index.native.ts'),
                errors: [{messageId: 'reExportedValue', data: {exportName: '*', source: 'lottie-react-native', contract: '`types.ts`'}}],
            },
            {
                // Given forwardRef with only the ref type from the contract, When linted, Then it is reported, since the props type argument is what callers use
                code: "import {forwardRef} from 'react'; import type {Ref} from './types'; export default forwardRef<Ref, {title: string}>((props, ref) => null);",
                filename: fixture('typed/index.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given a component with one overload taking the contract and one that doesn't, When linted, Then it is reported, since callers can use either
                code: "import type {ReactNode} from 'react'; import type Props from './types'; function Component(props: Props): ReactNode; function Component(props: {other: number}): ReactNode; function Component() { return null; } export default Component;",
                filename: fixture('typed/index.native.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given an overload taking the contract over an implementation taking another type, When linted, Then it is reported, since callers can't pass the props the implementation reads
                code: "import type {ReactNode} from 'react'; import type Props from './types'; type NativeProps = {isCompact?: boolean}; function Component(props: Props): ReactNode; function Component({isCompact}: NativeProps) { return isCompact ? null : null; } export default Component;",
                filename: fixture('typed/index.native.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given an overload built from the contract over an implementation taking the contract, When linted, Then it is reported, since callers only see the narrowed overload
                code: "import type {ReactNode} from 'react'; import type Props from './types'; function Component(props: Omit<Props, 'onPress'>): ReactNode; function Component(props: Props) { return null; } export default Component;",
                filename: fixture('typed/index.native.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given a module with no contract that exports a function and a constant, When linted, Then each export is reported, so a new export raises the seatbelt count
                code: 'export const LIMIT = 3; export function getValue() { return LIMIT; }',
                filename: fixture('missing/index.native.ts'),
                errors: [
                    {messageId: 'missingContract', data: {file: 'index.native.ts', exportName: 'LIMIT', expected: '`types.ts`'}},
                    {messageId: 'missingContract', data: {file: 'index.native.ts', exportName: 'getValue', expected: '`types.ts`'}},
                ],
            },
            {
                // Given a SCREAMING_CASE function typed by its first parameter, When linted, Then it is reported, since it's a value, not a component
                code: "import type Options from './types'; export const GET_VALUE = (options: Options) => '';",
                filename: fixture('typed/index.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'GET_VALUE', contract: '`types.ts`'}}],
            },
            {
                // Given a native file in a module with no `types.ts`, When linted, Then it is reported, since nothing keeps it in sync with web
                code: 'export default function getValue() { return 1; }',
                filename: fixture('missing/index.native.ts'),
                errors: [{messageId: 'missingContract', data: {file: 'index.native.ts', exportName: 'default', expected: '`types.ts`'}}],
            },
            {
                // Given the default file of the same module, When linted, Then it is reported too, since every variant needs the contract
                code: 'const getValue = () => 1; export default getValue;',
                filename: fixture('missing/index.ts'),
                errors: [{messageId: 'missingContract', data: {file: 'index.ts', exportName: 'default', expected: '`types.ts`'}}],
            },
            {
                // Given a native module object exported with no contract, When linted, Then it is reported, since only `CONST` reads count as constants
                code: "import {NativeModules} from 'react-native'; export default NativeModules.Foo;",
                filename: fixture('missing/index.native.ts'),
                errors: [{messageId: 'missingContract', data: {file: 'index.native.ts', exportName: 'default', expected: '`types.ts`'}}],
            },
            {
                // Given a basename module with no contract, When linted, Then it is reported and names both files that could hold one
                code: 'export default function useFoo() {}',
                filename: fixture('basenameMissing/useFoo.ios.ts'),
                errors: [{messageId: 'missingContract', data: {file: 'useFoo.ios.ts', exportName: 'default', expected: '`useFoo.types.ts` or `types.ts`'}}],
            },
            {
                // Given an untyped basename module next to the directory's `types.ts`, When linted, Then it is reported and names only `types.ts`, since adding `<name>.types.ts` would break platform files already typed with it
                code: 'export default function getImageResolution() {}',
                filename: fixture('directoryTypes/getImageResolution.native.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given a basename module with only a constant next to the directory's `types.ts`, When linted, Then it is reported, since another platform file may export a function typed with that contract
                code: 'export default false;',
                filename: fixture('directoryTypes/getImageResolution.native.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given a basename module typed with the directory's `types.ts` although it has its own contract, When linted, Then it is reported, since platform files split between two contracts could drift
                code: "import type UseWebCamera from './types'; const useWebCamera: UseWebCamera = () => undefined; export default useWebCamera;",
                filename: fixture('basename/useWebCamera.native.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`useWebCamera.types.ts`'}}],
            },
            {
                // Given a contract that exists but a default export typed inline, When linted, Then it is reported, since the contract isn't used
                code: 'function Component({title}: {title: string}) { return null; } export default Component;',
                filename: fixture('typed/index.native.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given a component whose props are built from the contract type, When linted, Then it is reported, since `Omit` lets the platform file accept less than the contract
                code: "import type Props from './types'; function Component({title}: Omit<Props, 'onPress'>) { return null; } export default Component;",
                filename: fixture('typed/index.native.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given a hook typed only by its return type, When linted, Then it is reported, since its parameters can still differ between platforms
                code: "import type WindowDimensions from './types'; export default function useWindowDimensions(useCachedViewportHeight = false): WindowDimensions { return {width: 0, height: 0}; }",
                filename: fixture('typed/index.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given a function that isn't a component with a contract-typed first parameter, When linted, Then it is reported, since its other parameters and return type can differ
                code: "import type Options from './types'; function getValue(options: Options, fallback: number) { return fallback; } export default getValue;",
                filename: fixture('typed/index.native.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given a hook typed through an overload signature, When linted, Then it is reported, since only components may use one: hooks annotate a variable with a function type
                code: "import type {Options, Result} from './types'; function useValue(options: Options): Result; function useValue() { return {}; } export default useValue;",
                filename: fixture('typed/index.native.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given a value that shares its name with a local type, When linted, Then it is reported, since the export still has a runtime value and the local type isn't the contract
                code: 'type IsMobile = () => boolean; const IsMobile: IsMobile = () => false; export {IsMobile};',
                filename: fixture('typed/index.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'IsMobile', contract: '`types.ts`'}}],
            },
            {
                // Given a typed named export next to an untyped one, When linted, Then only the untyped export is reported
                code: "import type {IsMobile} from './types'; const isMobile: IsMobile = () => false; const isSafari = () => false; export {isMobile, isSafari};",
                filename: fixture('typed/index.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'isSafari', contract: '`types.ts`'}}],
            },
            {
                // Given a default export that re-exports a library component, When linted, Then it is reported with its source, since its props may differ from the contract
                code: "import LottieView from 'lottie-react-native'; export default LottieView;",
                filename: fixture('typed/index.native.ts'),
                errors: [{messageId: 'reExportedValue', data: {exportName: 'default', source: 'lottie-react-native', contract: '`types.ts`'}}],
            },
            {
                // Given values every platform file passes through from a shared sibling, When linted, Then each is reported with its source, so callers can import it from there
                code: "import {Actions} from './Context'; const Provider = Actions; export {Actions, Provider}; export {useState} from './Context';",
                filename: fixture('typed/index.ios.ts'),
                errors: [
                    {messageId: 'reExportedValue', data: {exportName: 'Actions', source: './Context', contract: '`types.ts`'}},
                    {messageId: 'reExportedValue', data: {exportName: 'Provider', source: './Context', contract: '`types.ts`'}},
                    {messageId: 'reExportedValue', data: {exportName: 'useState', source: './Context', contract: '`types.ts`'}},
                ],
            },
            {
                // Given a type with the right name from another module, When linted, Then it is reported, since only the module's own contract counts
                code: "import type Props from '../other/types'; function Component(props: Props) { return null; } export default Component;",
                filename: fixture('typed/index.native.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given a default export checked with `satisfies`, When linted, Then it is reported, since STYLE.md asks for an annotation
                code: "import type Options from './types'; const options = {animation: 'none'} satisfies Options; export default options;",
                filename: fixture('typed/index.ts'),
                errors: [{messageId: 'satisfiesExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given `satisfies` directly on the export, When linted, Then it is reported the same way
                code: "import type Options from './types'; export default {animation: 'none'} satisfies Options;",
                filename: fixture('typed/index.native.ts'),
                errors: [{messageId: 'satisfiesExport', data: {exportName: 'default', contract: '`types.ts`'}}],
            },
            {
                // Given a basename module whose `<name>.types.ts` exists but isn't imported, When linted, Then it is reported and names that contract
                code: 'const useWebCamera = () => undefined; export default useWebCamera;',
                filename: fixture('basename/useWebCamera.ts'),
                errors: [{messageId: 'untypedExport', data: {exportName: 'default', contract: '`useWebCamera.types.ts`'}}],
            },
        ],
    });

    it('notices a platform file added after its folder was linted', () => {
        // Given a lone `index.ts` that was already linted, since the editor's lint server keeps running while files change
        const linter = new Linter({cwd: fixturesRoot});
        const lint = () =>
            linter.verify(
                'export default function foo() {}',
                {files: ['**/*.ts'], languageOptions, plugins: {local: {rules: {[ruleModule.name]: ruleModule}}}, rules: {[`local/${ruleModule.name}`]: 'error'}},
                {filename: fixture('addedLater/index.ts')},
            );
        expect(lint()).toEqual([]);

        // When a platform variant is added next to it and the same file is linted again
        fs.writeFileSync(fixture('addedLater/index.native.ts'), '');

        // Then the missing contract is reported, since a stale folder listing would hide the new variant
        expect(lint()).toEqual([expect.objectContaining({messageId: 'missingContract'})]);
    });
});
