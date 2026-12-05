import {createRequire} from 'node:module';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

import mark from './marks.cjs';

const appRoot = process.cwd();
mark('repack.config-import.start');
const {default: appConfig} = await import(pathToFileURL(path.join(appRoot, 'rspack.config.mjs')).href);
mark('repack.config-import.end');

const pluginName = 'RepackBench';

function timeTap(hook, name, scope) {
    hook.intercept({
        register(tap) {
            if (tap.name !== name) {
                return tap;
            }
            const original = tap.fn;
            if (tap.type === 'promise') {
                return {
                    ...tap,
                    async fn(...args) {
                        mark(`${scope}.start`);
                        try {
                            return await original(...args);
                        } finally {
                            mark(`${scope}.end`);
                        }
                    },
                };
            }
            if (tap.type !== 'sync') {
                throw new Error(`Unexpected tap type for ${name}: ${tap.type}`);
            }
            return {
                ...tap,
                fn(...args) {
                    mark(`${scope}.start`);
                    try {
                        return original(...args);
                    } finally {
                        mark(`${scope}.end`);
                    }
                },
            };
        },
    });
}

class RepackBenchPlugin {
    constructor(trace) {
        this.trace = trace;
    }

    apply(compiler) {
        mark('rspack.plugin-apply', {cache: compiler.options.cache || false});
        for (const name of ['beforeRun', 'beforeCompile', 'afterCompile', 'emit', 'afterEmit', 'afterDone']) {
            compiler.hooks[name].tap(pluginName, () => mark(`rspack.hook.${name}`));
        }
        compiler.hooks.thisCompilation.tap(pluginName, (compilation) => {
            timeTap(compilation.hooks.processAssets, 'SentryDebugIdPlugin', 'repack.sentry-stamp-map');
        });
        timeTap(compiler.hooks.done, 'RepackOutputPlugin', 'repack.copy-output');

        const close = compiler.close.bind(compiler);
        compiler.close = (callback) => {
            mark('rspack.close.start');
            close((error) => {
                mark('rspack.close.end', {failed: Boolean(error)});
                if (!this.trace) {
                    callback(error);
                    return;
                }
                this.trace.cleanup().then(
                    () => callback(error),
                    (traceError) => callback(error ?? traceError),
                );
            });
        };
    }
}

export default async function configureRepackBenchmark(env, args) {
    mark('repack.config.start');
    const config = await appConfig(env, args);
    // Select the cache independently of the native reset flag so both sides use the same bundle arguments.
    if (process.env.REPACK_BENCH_MEMORY_CACHE === '1') {
        config.cache = {type: 'memory'};
    }
    if (process.env.REPACK_BENCH_APP_CJS_WORKER === '1') {
        // Only the App loader moves to a worker, so dependency loader settings and transform order stay fixed.
        const appRule = config.module.rules.find((rule) => Array.isArray(rule.include) && rule.include.includes(path.join(appRoot, 'src')));
        const cjsLoader = appRule?.use.find((use) => use.loader === path.join(appRoot, 'config/repack/cjs-inline-requires-loader.mjs'));
        if (!cjsLoader) {
            throw new Error('The App CJS loader was not found');
        }
        // Rspack uses the options object to identify the worker loader.
        cjsLoader.options ??= {};
        cjsLoader.parallel = true;
    }
    let trace;
    if (process.env.REPACK_BENCH_TRACE_FILE) {
        const appRequire = createRequire(path.join(appRoot, 'package.json'));
        const {rspack} = appRequire('@rspack/core');
        trace = rspack.experiments.globalTrace;
        await trace.register(process.env.REPACK_BENCH_TRACE_FILTER ?? 'OVERVIEW', process.env.REPACK_BENCH_TRACE_LAYER ?? 'logger', process.env.REPACK_BENCH_TRACE_FILE);
    }
    config.plugins.push(new RepackBenchPlugin(trace));
    mark('repack.config.end');
    return config;
}
