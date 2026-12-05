import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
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
        if (process.env.REPACK_BENCH_MODULE_DIGEST) {
            compiler.hooks.done.tap(pluginName, (stats) => {
                const modules = [];
                for (const module of stats.compilation.modules) {
                    const identifier = module.identifier();
                    if (!identifier.includes('/config/repack/cjs-inline-requires-loader.mjs') || !identifier.includes(`${appRoot}/src/`)) {
                        continue;
                    }
                    // The loader options reference becomes part of Rspack's module identifier even when it is empty.
                    const key = identifier.replace(/(cjs-inline-requires-loader\.mjs)\?\?[^!|]+/g, '$1');
                    const original = module.originalSource()?.source();
                    if (original === undefined) {
                        throw new Error(`Missing source for App module: ${key}`);
                    }
                    modules.push([key, createHash('sha256').update(original).digest('hex')]);
                }
                if (!modules.length) {
                    throw new Error('No App CJS modules to compare');
                }
                const sha256 = createHash('sha256').update(JSON.stringify(modules.sort())).digest('hex');
                writeFileSync(process.env.REPACK_BENCH_MODULE_DIGEST, JSON.stringify({count: modules.length, sha256}));
            });
        }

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
    const cjsPlacement = process.env.REPACK_BENCH_APP_CJS_PLACEMENT;
    if (cjsPlacement) {
        const appRule = config.module.rules.find((rule) => Array.isArray(rule.include) && rule.include.includes(path.join(appRoot, 'src')));
        const cjsLoader = appRule?.use.find((use) => use.loader === path.join(appRoot, 'config/repack/cjs-inline-requires-loader.mjs'));
        if (!cjsLoader) {
            throw new Error('The App CJS loader was not found');
        }
        // Use the same options reference on both sides so Rspack assigns identical module IDs.
        cjsLoader.options ??= {};
        cjsLoader.parallel = cjsPlacement === 'worker';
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
