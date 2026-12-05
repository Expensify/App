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

function normalizeModuleIdentifier(identifier) {
    return identifier.replace(/(cjs-inline-requires-loader\.mjs)\?\?[^!|]+/g, '$1');
}

function hashSortedRecords(records) {
    const serialized = records.map((record) => JSON.stringify(record)).sort();
    return createHash('sha256').update(serialized.join('\n')).digest('hex');
}

function measureModuleGraph(compilation) {
    const dependencies = [];
    const appSources = [];
    const chunks = [];
    for (const module of compilation.modules) {
        const identifier = module.identifier();
        const key = normalizeModuleIdentifier(identifier);
        const outgoing = compilation.moduleGraph.getOutgoingConnections(module).map((connection) => {
            const destination = connection.resolvedModule ?? connection.module;
            const dependency = connection.dependency;
            return [dependency.type, dependency.request ?? null, destination ? normalizeModuleIdentifier(destination.identifier()) : null];
        });
        dependencies.push([key, outgoing.map((edge) => JSON.stringify(edge)).sort()]);
        if (identifier.includes('/config/repack/cjs-inline-requires-loader.mjs') && identifier.includes(`${appRoot}/src/`)) {
            const source = module.originalSource()?.source();
            if (source === undefined) {
                throw new Error(`Missing source for App module: ${key}`);
            }
            appSources.push([key, createHash('sha256').update(source).digest('hex')]);
        }
    }
    for (const chunk of compilation.chunks) {
        const members = compilation.chunkGraph
            .getChunkModules(chunk)
            .map((module) => normalizeModuleIdentifier(module.identifier()))
            .sort();
        const entries = [...compilation.chunkGraph.getChunkEntryModulesIterable(chunk)].map((module) => normalizeModuleIdentifier(module.identifier()));
        chunks.push([chunk.name ?? null, chunk.canBeInitial(), entries.sort(), members]);
    }
    if (!appSources.length) {
        throw new Error('No App CJS modules to compare');
    }
    return {
        app_module_count: appSources.length,
        app_source_sha256: hashSortedRecords(appSources),
        graph_module_count: dependencies.length,
        graph_sha256: hashSortedRecords(dependencies),
        chunks_sha256: hashSortedRecords(chunks),
    };
}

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
                writeFileSync(process.env.REPACK_BENCH_MODULE_DIGEST, JSON.stringify(measureModuleGraph(stats.compilation)));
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
    if (process.env.REPACK_BENCH_NAMED_MODULE_IDS === '1') {
        // Stable source-based IDs let the diagnostic compare factory and map output across the options change.
        config.optimization.moduleIds = 'named';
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
