/**
 * @jest-environment node
 */
import {transformSync} from 'esbuild';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';

import cjsInlineRequiresLoader from '../../config/repack/cjs-inline-requires-loader.mjs';

type LoaderContext = {
    async: () => (error: Error | null, code?: string) => void;
    getOptions: () => Record<string, unknown>;
    resourcePath: string;
};

const ENTRY_PATH = join(__dirname, '../../src/Expensify.tsx');

/** Compiles a source file into the CommonJS that native bundles run, where each used import loads on first use. */
function compileForNative(path: string): Promise<string> {
    const source = transformSync(readFileSync(path, 'utf8'), {loader: 'tsx', jsx: 'automatic'}).code;
    return new Promise((resolve, reject) => {
        const context: LoaderContext = {
            async: () => (error, code) => (error ? reject(error) : resolve(code ?? '')),
            getOptions: () => ({sourcemap: false}),
            resourcePath: path,
        };
        (cjsInlineRequiresLoader as (this: LoaderContext, source: string) => Promise<void>).call(context, source);
    });
}

/** Evaluates compiled code and returns the modules it loaded while evaluating, with every module replaced by a callable stub. */
function getModulesLoadedOnEvaluation(code: string): string[] {
    const stub: unknown = new Proxy(() => {}, {get: (_target, key) => (key === Symbol.toPrimitive ? () => '' : stub), apply: () => stub});
    const loaded: string[] = [];
    const moduleObject = {exports: {}};
    vm.runInNewContext(code, {
        require: (name: string) => {
            loaded.push(name);
            return stub;
        },
        exports: moduleObject.exports,
        module: moduleObject,
        process: {env: {}},
    });
    return loaded;
}

describe('Expensify.tsx on native', () => {
    it('loads only the report subscription of the IOU actions before any screen renders', async () => {
        // Given the app root compiled the way native bundles are
        const code = await compileForNative(ENTRY_PATH);

        // When the module is evaluated, before React renders anything
        const loadedModules = getModulesLoadedOnEvaluation(code);

        // Then the reports are subscribed to, because the first Onyx callback is async and the first expense reads the chats synchronously
        expect(loadedModules).toContain('./libs/actions/IOU/AllReports');
        // And the other IOU subscriptions still wait for their first use, because startup does not need transactions, actions or snapshots
        expect(loadedModules).not.toContain('./libs/actions/IOU');
    });
});
