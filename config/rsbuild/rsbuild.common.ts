import type {RsbuildConfig} from '@rsbuild/core';
import type {Compiler, DefinePluginOptions, RspackPluginInstance, SwcJsMinimizerRspackPluginOptions} from '@rspack/core';

import {InjectManifest} from '@aaroon/workbox-rspack-plugin';
import {pluginSvgr} from '@rsbuild/plugin-svgr';
import {RsdoctorRspackPlugin} from '@rsdoctor/rspack-plugin';
import {rspack} from '@rspack/core';
import canvaskitPackageJson from 'canvaskit-wasm/package.json' with {type: 'json'};
import {execSync} from 'child_process';
import dotenv from 'dotenv';
import fs from 'fs';
import {createRequire} from 'module';
import path from 'path';
import {fileURLToPath} from 'url';

import type Environment from './types.ts';

// Relative on purpose: module aliases are not resolved when this config is evaluated.
// @ts-expect-error -- Can't use .ts extensions without allowImportingTsExtensions in tsconfig
import getSharedProductHostForEnvironment from '../../src/libs/getSharedProductHostForEnvironment.ts'; // eslint-disable-line @dword-design/import-alias/prefer-alias
// @ts-expect-error -- Can't use .ts extensions without allowImportingTsExtensions in tsconfig
import SENTRY_APPLICATION_KEY from '../../src/libs/telemetry/sentryApplicationKey.ts'; // eslint-disable-line @dword-design/import-alias/prefer-alias
// Relative on purpose: module aliases are not resolved when this config is evaluated.
// @ts-expect-error -- Can't use .ts extensions without allowImportingTsExtensions in tsconfig
import getAppVersion from '../../src/libs/VersionUtils.ts'; // eslint-disable-line @dword-design/import-alias/prefer-alias
import oxcReactCompilerConfig from '../babel/oxcReactCompilerConfig.js';
// @ts-expect-error -- Can't use .ts extensions without allowImportingTsExtensions in tsconfig
import BrotliCompressionPlugin from './BrotliCompressionPlugin.ts';
// @ts-expect-error -- Can't use .ts extensions without allowImportingTsExtensions in tsconfig
import CustomVersionFilePlugin from './CustomVersionFilePlugin.ts';
// @ts-expect-error -- Can't use .ts extensions without allowImportingTsExtensions in tsconfig
import {FORWARDED_DEVELOPMENT_ENV_KEYS} from './developmentEnvKeys.ts';
// @ts-expect-error -- Can't use .ts extensions without allowImportingTsExtensions in tsconfig
import ModuleInitTimingPlugin from './ModuleInitTimingPlugin.ts';
// @ts-expect-error -- Can't use .ts extensions without allowImportingTsExtensions in tsconfig
import RspackPreloadPlugin from './RspackPreloadPlugin.ts';

const require = createRequire(import.meta.url);

// The PDF.js worker ships already minified. Marking it as minified keeps the JS minimizers (the one configured below
// and the default one that '...' adds) from minifying it again, which made it larger and stripped Mozilla's Apache
// license notice from the top of the file.
const markPDFWorkerMinifiedPlugin: RspackPluginInstance = {
    apply(compiler: Compiler) {
        compiler.hooks.thisCompilation.tap('MarkPDFWorkerMinified', (compilation) => {
            compilation.hooks.processAssets.tap({name: 'MarkPDFWorkerMinified', stage: rspack.Compilation.PROCESS_ASSETS_STAGE_ADDITIONS}, () => {
                for (const {name} of compilation.getAssets()) {
                    if (name.startsWith('pdf.worker.min.')) {
                        compilation.updateAsset(
                            name,
                            (source) => source,
                            (info) => ({...info, minimized: true}),
                        );
                    }
                }
            });
        });
    },
};

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

dotenv.config();

function getCurrentBranchName(): string {
    try {
        return execSync('git rev-parse --abbrev-ref HEAD', {encoding: 'utf-8'}).trim();
    } catch {
        return '';
    }
}

const localBranchName = getCurrentBranchName();

/**
 * CanvasKit ships as a matched pair: the JS glue (`canvaskit.js`, bundled into a content-hashed chunk) and
 * the `canvaskit.wasm` binary it instantiates. The pair is only compatible within a single `canvaskit-wasm`
 * release, so the binary must be served from a URL that changes with the release too. Otherwise a client can
 * pair one deploy's glue with another deploy's binary (stale HTTP cache, or a tab that outlived a deploy and
 * got claimed by the new service worker) and CanvasKit either fails to link (`LinkError: Import #N "a" "wd"`)
 * or links against the wrong exports and resolves without its bindings (`PictureRecorder is not a constructor`).
 * See https://github.com/Expensify/App/issues/102042.
 */
const CANVASKIT_WASM_FILENAME = `canvaskit-${canvaskitPackageJson.version}.wasm`;

/**
 * React Compiler + react-native-worklets loaders.
 */
function getOxcAndWorkletsLoaders(isDevServer: boolean) {
    return [
        {loader: path.resolve(dirname, './loaders/worklets-loader.mjs')},
        {
            loader: path.resolve(dirname, './loaders/oxc-react-compiler-loader.mjs'),
            options: {
                reactCompiler: oxcReactCompilerConfig({
                    // The empty string matches every path, replacing the default filter that skips
                    // node_modules. Web only: native must not compile dependencies.
                    sources: [''],
                }),
                jsx: {runtime: 'automatic', development: isDevServer, refresh: isDevServer},
            },
        },
    ];
}

/**
 * These RN packages ship non-transpiled JSX and rely on the "react-native" import (aliased to
 * react-native-web below), so they need to go through the same OXC transform pipeline as our own
 * source rather than being treated as opaque.
 */
const INCLUDED_NODE_MODULES = [
    'react-native-reanimated',
    'react-native-worklets',
    'react-native-picker-select',
    'react-native-web',
    'react-native-webview',
    '@react-native-picker',
    '@react-navigation/material-top-tabs',
    '@react-navigation/native',
    '@react-navigation/native-stack',
    '@react-navigation/stack',
    'react-native-gesture-handler',
    'react-native-google-places-autocomplete',
    'react-native-qrcode-svg',
    'react-native-view-shot',
    '@react-native/assets',
    'expo',
    'expo-audio',
    'expo-video',
    'expo-image',
    'expo-image-manipulator',
    // Lets knip see that expo-modules-core is used. Remove together with this entry.
    /** @type {import('expo-modules-core')} */
    'expo-modules-core',
    'victory-native',
    'react-native-skia',
    '@native-html/render',
    '@native-html/transient-render-engine',
];

// Matches node_modules paths that are in the allowlist above
const includedNodeModulesRegex = new RegExp(`node_modules/(${INCLUDED_NODE_MODULES.join('|')})`);

const environmentToLogoSuffixMap: Record<string, string> = {
    production: '-dark',
    staging: '-stg',
    dev: '-dev',
    adhoc: '-adhoc',
};

function mapEnvironmentToLogoSuffix(environmentFile: string): string {
    let environment = environmentFile.split('.').at(2);
    if (typeof environment === 'undefined') {
        environment = 'dev';
    }
    return environmentToLogoSuffixMap[environment];
}

/**
 * `source.define` values shared between the main app build (below) and Storybook (via
 * `.storybook/rsbuild.config.ts`), so both bundle the same `__DEV__`/`__REACT_WEB_CONFIG__`/
 * `__GIT_BRANCH__` values for a given env file.
 */
function getDefineValues(file: string): DefinePluginOptions {
    const isDevelopmentFile = file === '.env' || file === '.env.development';
    const parsedConfig = dotenv.config({path: file}).parsed;
    const developmentOverrides = isDevelopmentFile
        ? Object.fromEntries(FORWARDED_DEVELOPMENT_ENV_KEYS.flatMap((key: string) => (process.env[key] === undefined ? [] : [[key, process.env[key]]])))
        : {};
    /* eslint-disable @typescript-eslint/naming-convention */
    return {
        process: {env: {}},
        // react-native-worklets (and other RN libs) reference the Node.js `global` identifier,
        // which is undefined in the browser. Map it to `globalThis` so the web bundle doesn't throw
        // "global is not defined". Rspack (unlike webpack 4) does not auto-provide `global`.
        global: 'globalThis',
        // Define EXPO_OS for web platform to fix expo-modules-core warning
        'process.env.EXPO_OS': JSON.stringify('web'),
        __REACT_WEB_CONFIG__: JSON.stringify({
            ...parsedConfig,
            ...developmentOverrides,
        }),

        // React Native JavaScript environment requires the global __DEV__ variable to be accessible.
        // @native-html/render uses variable to log exclusively during development.
        // See https://reactnative.dev/docs/javascript-environment
        __DEV__: /staging|prod|adhoc/.test(file) === false,
        // Expose the current git branch so the debug menu can display it in the browser tab title.
        // Empty string in non-development builds.
        __GIT_BRANCH__: JSON.stringify(isDevelopmentFile ? localBranchName : ''),
        // Where `SkiaWebChart` tells CanvasKit to fetch its wasm binary from. Versioned so the glue in this
        // bundle can never be paired with another release's binary (see `CANVASKIT_WASM_FILENAME`).
        __CANVASKIT_WASM_URL__: JSON.stringify(`/${CANVASKIT_WASM_FILENAME}`),
        // The host that serves both New Expensify and Expensify Classic in this build's environment. The service worker can't read the app
        // config, so both bundles get it from here. An empty string matches no host.
        __SHARED_PRODUCT_HOST__: JSON.stringify(getSharedProductHostForEnvironment(parsedConfig?.ENVIRONMENT ?? 'development') ?? ''),
    };
    /* eslint-enable @typescript-eslint/naming-convention */
}

/**
 * Config shared between the main app build (below) and Storybook (via
 * `.storybook/rsbuild.config.ts`): source defines, module resolution, and the SVG/OXC transform
 * pipeline. Deliberately excludes anything that assumes a single-page `web/index.html` app shell
 * (HTML template, service worker, Sentry release upload, static asset copying), since Storybook
 * manages its own HTML/output and isn't a deployable release of the app.
 */
const getSharedConfiguration = ({file = '.env', isDevServer = false}: Environment): RsbuildConfig => {
    /* eslint-disable @typescript-eslint/naming-convention */
    return {
        source: {
            define: getDefineValues(file),
        },
        resolve: {
            alias: {
                // The JSDoc types in this block only let knip see that these packages are used. Remove each with its alias.
                /** @type {import('lodash-es')} */
                lodash: 'lodash-es',
                /** @type {import('react-web-config')} */
                'react-native-config': 'react-web-config',
                'react-native$': 'react-native-web',
                // Use victory-native source files instead of pre-compiled dist (which uses CommonJS exports)
                'victory-native': path.resolve(dirname, '../../node_modules/victory-native/src/index.ts'),
                // Use @native-html source files instead of their CommonJS builds, which `require('ramda')` whole and
                // can't be tree-shaken. The sources import ramda as ES modules, so only the functions they use are bundled.
                '@native-html/render$': path.resolve(dirname, '../../node_modules/@native-html/render/src/index.ts'),
                '@native-html/transient-render-engine$': path.resolve(dirname, '../../node_modules/@native-html/transient-render-engine/src/index.ts'),
                // Required for react-native-skia web support
                'react-native/Libraries/Image/AssetRegistry': false,
                // RN 0.87+ moved the asset registry into core (react-native/asset-registry, a Flow file) and no longer
                // depends on @react-native/assets-registry. expo-asset/expo-image import the new path, react-native-svg
                // still imports the old package. On web both should resolve to react-native-web's registry.
                // Drop the @react-native/assets-registry alias (and the package in package.json and knip.json) once
                // react-native-svg stops importing it on web: https://github.com/software-mansion/react-native-svg/issues/3087
                'react-native/asset-registry': 'react-native-web/dist/modules/AssetRegistry',
                '@react-native/assets-registry/registry': 'react-native-web/dist/modules/AssetRegistry',
                // @sentry/react-native references the optional expo-updates module. We do not install it,
                // so web/Storybook bundles should treat it as unavailable instead of failing resolution.
                'expo-updates': false,
                // @sentry/react-native references Expo Router internally. We do not install it, so web/Storybook
                // bundles should treat it as unavailable instead of failing resolution.
                'expo-router/build/global-state/router-store': false,
                // Use legacy build of pdfjs-dist to support older browsers
                'pdfjs-dist$': path.resolve(dirname, '../../node_modules/pdfjs-dist/legacy/build/pdf.mjs'),
                '@assets': path.resolve(dirname, '../../assets'),
                '@components': path.resolve(dirname, '../../src/components/'),
                '@hooks': path.resolve(dirname, '../../src/hooks/'),
                '@libs': path.resolve(dirname, '../../src/libs/'),
                '@navigation': path.resolve(dirname, '../../src/libs/Navigation/'),
                '@pages': path.resolve(dirname, '../../src/pages/'),
                '@prompts': path.resolve(dirname, '../../prompts'),
                '@styles': path.resolve(dirname, '../../src/styles/'),
                '@src': path.resolve(dirname, '../../src/'),
                '@userActions': path.resolve(dirname, '../../src/libs/actions/'),
                '@selectors': path.resolve(dirname, '../../src/selectors/'),
            },
            // Resolve web-specific implementations (`.web.*`) before bare files so React Native
            // libraries and our own app-level overrides both pick up their browser variants.
            extensions: ['.web.js', '.js', '.jsx', '.web.ts', '.web.tsx', '.ts', '.tsx'],
        },
        plugins: [
            // Matches the app's SVG import convention: every non-node_modules SVG import resolves to a
            // React component by default.
            pluginSvgr({
                svgrOptions: {exportType: 'default'},
                exclude: /node_modules/,
            }),
        ],
        tools: {
            // Skip default .js loader that strips JSX/TypeScript and breaks Fullstory/React Compiler transforms we add later via rules
            bundlerChain: (chain) => {
                chain.module
                    .rule('js')
                    .oneOf('js')
                    .exclude.add((resourcePath: string) => !resourcePath.includes('node_modules'))
                    .add(includedNodeModulesRegex)
                    .end();
            },
            rspack: (config, {addRules}) => {
                // canvaskit-wasm and expo's getBundleUrl.web.ts reference __filename/__dirname, which don't
                // exist in a browser bundle. Rspack's default ('warn-mock') mocks them to a fixed value but
                // also emits a "Module parse warning" every time; explicitly opting into 'mock' keeps the
                // same fixed-value behavior without the warning. This also matters for Storybook's
                // `--smoke-test`, which fails the build on any warning that isn't explicitly allow-listed.
                // eslint-disable-next-line no-param-reassign
                config.node = {
                    __filename: 'mock',
                    __dirname: 'mock',
                };
                // We can ignore the "module not installed" warning from lottie-react-native because we
                // are not using the library for JSON format of Lottie animations.
                // We also ignore React Compiler errors - they're deliberately warnings, not errors.
                // react-native-skia tries `react-native/asset-registry` (React Native 0.87+) inside a try block before the older path, so the miss is
                // expected. It must not be aliased to `false` like the older path: an empty module is truthy and would be used as the registry.
                // eslint-disable-next-line no-param-reassign
                config.ignoreWarnings = [
                    ...(config.ignoreWarnings ?? []),
                    /lottie-react-native\/lib\/module\/LottieView\/index\.web\.js/,
                    /oxc-react-compiler-loader:/,
                    /Module not found: Can't resolve 'react-native\/asset-registry'/,
                ];

                // Cache rules:
                // - Onyx and react-native-live-markdown can be modified on the fly, changes to other node_modules are not reflected live
                // - Applies to `dev`, `build`, and Storybook alike
                // eslint-disable-next-line no-param-reassign
                config.cache ??= {type: 'persistent'};
                if (typeof config.cache === 'object' && config.cache.type === 'persistent') {
                    // eslint-disable-next-line no-param-reassign
                    config.cache.snapshot = {
                        managedPaths: [/([\\/]node_modules[\\/](?!react-native-onyx|@expensify\/react-native-live-markdown))/],
                    };
                }

                // eslint-disable-next-line no-param-reassign
                config.resolve ??= {};
                // eslint-disable-next-line no-param-reassign
                config.resolve.fallback = {
                    'process/browser': require.resolve('process/browser'),
                    crypto: false,
                    fs: false,
                    path: false,
                };

                addRules([
                    // Emit the PDF.js worker as its own content-hashed file rather than inlining its ~1.2 MB source as a
                    // string in the importing chunk. Offline is covered by the deferred prefetch and the InjectManifest precache
                    // below, which includes every emitted asset under its size cap. usePDFWorker downloads it before the first PDF renders.
                    {
                        test: new RegExp('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs'),
                        type: 'asset/resource' as const,
                        // A `.js` extension gets the worker a Brotli twin (BrotliCompressionPlugin) that the Cloudflare
                        // worker serves, and the content-hashed name gets it the immutable Cache-Control header.
                        generator: {filename: '[name].[contenthash:10].js'},
                    },
                    {
                        // Small Lottie archives cannot be inlined because they have no data URL MIME type.
                        test: /\.lottie$/,
                        type: 'asset/resource' as const,
                    },
                    {
                        test: /\.m?js$/,
                        resolve: {fullySpecified: false},
                    },
                    // Rule for react-native-web-webview
                    {
                        test: /postMock.html$/,
                        type: 'asset',
                        generator: {filename: '[name].[ext]'},
                    },
                    {
                        resourceQuery: /raw/,
                        type: 'asset/source',
                    },
                    // This prevents import error coming from react-native-tab-view/lib/module/TabView.js
                    // where Pager is imported without extension due to having platform-specific implementations
                    {
                        // Lets knip see that react-native-tab-view is used. Remove together with this rule.
                        /** @type {import('react-native-tab-view')} */
                        test: /\.js$/,
                        resolve: {fullySpecified: false},
                        include: [path.resolve(dirname, '../../node_modules/react-native-tab-view/lib/module/TabView.js')],
                    },
                    // App source files (React Compiler enabled).
                    {
                        test: /\.(js|ts)x?$/,
                        // Exclude ALL node_modules (including the included-node_modules allowlist, handled below).
                        exclude: [/node_modules/, /\.native\.(js|jsx|ts|tsx)$/],
                        use: [
                            ...getOxcAndWorkletsLoaders(isDevServer),
                            // Fullstory annotation.
                            {
                                loader: path.resolve(dirname, './loaders/fullstory-annotation-loader.mjs'),
                            },
                        ],
                    },
                    // Included node_modules: Same OXC + React Compiler pass as app source above,
                    // minus the Fullstory pass, which only makes sense for our own components.
                    //
                    // `type: 'javascript/auto'` is required: some of these packages (e.g.
                    // react-native-reanimated's `webUtils.web.js`) mix ESM `export` with guarded
                    // CommonJS `require()` calls in the same file. Without this, rspack classifies
                    // the file as `javascript/esm` (because of the `export`s) and leaves `require()`
                    // as an unresolved free variable, so `require('react-native-web/...')` throws at
                    // runtime, gets swallowed by the surrounding try/catch, and leaves
                    // `createReactDOMStyle` undefined. That in turn makes reanimated's `_updatePropsJS`
                    // crash with "Cannot convert undefined or null to object", breaking every
                    // animated component on web (text input labels, tooltips, popovers, modals).
                    {
                        test: /\.(js|ts)x?$/,
                        include: [includedNodeModulesRegex],
                        exclude: [/\.native\.(js|jsx|ts|tsx)$/],
                        type: 'javascript/auto',
                        use: getOxcAndWorkletsLoaders(isDevServer),
                    },
                ]);

                return config;
            },
        },
    };
    /* eslint-enable @typescript-eslint/naming-convention */
};

/**
 * Get a production grade Rsbuild config for web
 */
const getCommonConfiguration = async ({file = '.env', platform = 'web', isDevServer = false}: Environment): Promise<RsbuildConfig> => {
    const isDevelopment = file === '.env' || file === '.env.development';
    const shouldCompressWithBrotli = !isDevelopment && file !== '.env.adhoc';
    const shared = getSharedConfiguration({file, platform, isDevServer});
    const sharedRspackTool = shared.tools?.rspack;
    const sentryWebpackPlugin = isDevelopment ? undefined : (await import('@sentry/webpack-plugin')).sentryWebpackPlugin;
    const {semanticVersion, buildNumber} = getAppVersion(process.env.npm_package_version ?? '');
    const releaseName = `${process.env.npm_package_name}@${semanticVersion}`;

    if (!isDevelopment) {
        console.debug(`[SENTRY ${platform.toUpperCase()}] Release: ${releaseName}`);
        console.debug(`[SENTRY ${platform.toUpperCase()}] Dist: ${buildNumber ?? 'none'}`);
        console.debug(`[SENTRY ${platform.toUpperCase()}] Assets Path: ${'./dist/**/*.{js,map}'}`);
    }

    /* eslint-disable @typescript-eslint/naming-convention */
    return {
        ...shared,
        source: {
            ...shared.source,
            define: {
                ...shared.source?.define,
                // Did `@sentry/webpack-plugin` stamp `applicationKey` into the chunks? Gates
                // `thirdPartyErrorFilterIntegration` in `src/libs/telemetry/integrations/index.web.ts`,
                // which can only classify frames when it did.
                __SENTRY_APPLICATION_KEY_STAMPED__: !!sentryWebpackPlugin,
            },
            // fonts.css is bundled rather than copied as a static file, so its font paths resolve to the same
            // content-hashed font files the charts import, and the browser downloads each font only once.
            entry: {main: ['./assets/css/fonts.css', './index.js']},
        },
        output: {
            target: 'web',
            distPath: {
                // Flatten every asset type back to the dist root (rather than Rsbuild's default
                // `static/js`, `static/font`, etc. subfolders) to match the layout `web/index.html`,
                // the service worker precache list, and HybridApp's CDN references all expect.
                root: 'dist',
                js: '',
                jsAsync: '',
                css: '',
                cssAsync: '',
                svg: '',
                font: '',
                wasm: '',
                image: '',
                media: '',
                assets: '',
            },
            filename: {
                // Use simple filenames in development to prevent memory leaks from contenthash changes
                js: isDevelopment ? '[name].bundle.js' : '[name]-[contenthash].bundle.js',
                // Rsbuild names HTML output after the entry key (`main.html`) by default; the app,
                // its service worker, and HybridApp's CDN references all expect `index.html`.
                html: 'index.html',
            },
            assetPrefix: '/',
            sourceMap: {
                js: isDevelopment ? 'eval-source-map' : 'source-map',
            },
            cleanDistPath: true,
            copy: [
                {from: 'web/favicon.png'},
                {from: 'web/favicon-unread.png'},
                {from: 'web/favicon-concierge-unread.png'},
                {from: 'web/og-preview-image.png'},
                {from: 'web/apple-touch-icon.png'},
                {from: 'web/robots.txt'},
                {from: 'assets/images/expensify-app-icon.svg'},
                {from: 'web/manifest.json'},
                {from: 'assets/css/pdf.css', to: 'css/pdf.css'},
                {from: 'assets/sounds', to: 'sounds'},
                {from: 'assets/pdfs', to: 'pdfs'},
                {from: 'node_modules/react-pdf/dist/Page/AnnotationLayer.css', to: 'css/AnnotationLayer.css'},
                {from: 'node_modules/react-pdf/dist/Page/TextLayer.css', to: 'css/TextLayer.css'},
                {from: '.well-known/apple-app-site-association', to: '.well-known/apple-app-site-association', toType: 'file'},
                {from: '.well-known/assetlinks.json', to: '.well-known/assetlinks.json'},
                // https://github.com/wojtekmaj/react-pdf#copying-cmaps
                {from: 'node_modules/pdfjs-dist/cmaps/', to: 'cmaps/'},
                // Group‑IB web SDK injection file
                {from: 'web/snippets/gib.js', to: 'gib.js'},
                // CanvasKit WASM binary for react-native-skia web support (uses the full build). Emitted
                // under a versioned name so it can't be served stale against newer glue. The URL is passed to
                // the app through the `__CANVASKIT_WASM_URL__` define above.
                {from: 'node_modules/canvaskit-wasm/bin/full/canvaskit.wasm', to: CANVASKIT_WASM_FILENAME},
            ],
        },
        html: {
            template: 'web/index.html',
            templateParameters: {
                splashLogo: fs.readFileSync(path.resolve(dirname, `../../assets/images/new-expensify${mapEnvironmentToLogoSuffix(file)}.svg`), 'utf-8'),
                isWeb: platform === 'web',
                isProduction: file === '.env.production',
                isStaging: file === '.env.staging',
                useThirdPartyScripts: process.env.USE_THIRD_PARTY_SCRIPTS === 'true' || (platform === 'web' && ['.env.production', '.env.staging'].includes(file)),
            },
        },
        performance: {
            // Rsbuild's default exclusion, plus the `.br` twins BrotliCompressionPlugin emits below: listing them would
            // double the report with a meaningless "gzipped size" of already-Brotli-compressed bytes.
            printFileSize: {exclude: (asset) => /\.(?:map|LICENSE\.txt|d\.(?:ts|mts|cts)|br)$/.test(asset.name)},
            // heic-to library is used sparsely so we load it as a separate chunk to reduce initial bundle size
            // ExpensifyIcons/illustrations chunks are loaded eagerly for offline support
            // Vendor: extract all 3rd party deps (~75% of App) to a separate js file for better caching
            chunkSplit: {
                strategy: 'custom',
                splitChunks: {
                    cacheGroups: {
                        heicTo: {
                            test: /[\\/]node_modules[\\/](heic-to)[\\/]/,
                            // Prefetched once the app has started (see the deferred RspackPreloadPlugin below), so HEIC conversion
                            // works offline even before the service worker has finished installing.
                            name: 'heicTo',
                            chunks: 'all',
                            priority: 10,
                        },
                        expensifyIcons: {
                            test: /[\\/]src[\\/]components[\\/]Icon[\\/]chunks[\\/]expensify-icons\.chunk\.ts$/,
                            name: 'expensifyIcons',
                            chunks: 'all',
                        },
                        illustrations: {
                            test: /[\\/]src[\\/]components[\\/]Icon[\\/]chunks[\\/]illustrations\.chunk\.ts$/,
                            name: 'illustrations',
                            chunks: 'all',
                        },
                        vendor: {
                            test: /[\\/]node_modules[\\/]/,
                            name: 'vendors',
                            chunks: 'initial',
                        },
                    },
                },
            },
        },
        tools: {
            bundlerChain: shared.tools?.bundlerChain,
            rspack: (config, utils) => {
                // `sharedRspackTool`'s declared return type includes `Promise<void | RspackOptions>` because
                // that's a valid shape for `tools.rspack` in general, but `getSharedConfiguration`'s own
                // callback above never actually returns a Promise. Cast away the Promise branch so callers can
                // keep mutating the result synchronously.
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                const afterShared = (typeof sharedRspackTool === 'function' ? (sharedRspackTool(config, utils) ?? config) : config) as typeof config;
                const {HtmlPlugin} = utils;

                // Preserve the class name for ImageManipulator (expo module), mirroring the TerserPlugin
                // options used previously under webpack. rspack's types only declare `keep_classnames` as a
                // boolean, but the underlying SWC minifier accepts a RegExp too (verified: ImageManipulator's
                // classname survives minification in the output bundle).
                afterShared.optimization = {
                    ...afterShared.optimization,
                    minimizer: [
                        new rspack.SwcJsMinimizerRspackPlugin({
                            minimizerOptions: {
                                compress: {passes: 2},
                                keep_classnames: /ImageManipulator|ImageModule/,
                                mangle: {keep_fnames: true},
                            } as SwcJsMinimizerRspackPluginOptions['minimizerOptions'],
                        }),
                        '...',
                    ],
                };

                afterShared.plugins ??= [];
                afterShared.plugins.push(
                    markPDFWorkerMinifiedPlugin,
                    // Only emit the SW for non-development builds. In dev, the dev-server's HMR
                    // and the SW's caching behavior fight each other and confuse hot reloads.
                    // Remove this guard locally if you want to actually exercise the SW.
                    ...(isDevelopment
                        ? []
                        : [
                              new InjectManifest({
                                  swSrc: path.resolve(dirname, '../../web/service-worker.ts'),
                                  swDest: 'service-worker.js',
                                  // Cap is generous on purpose: the vendor (~6.5 MiB), main (~5.5 MiB),
                                  // authScreens.prefetch (~10.1 MiB) chunks and the canvaskit wasm (~7.7 MiB) are
                                  // all critical for offline boot, so we precache the lot. JS chunks are
                                  // content-hashed and the wasm is versioned (see `CANVASKIT_WASM_FILENAME`),
                                  // so growth here only costs first-install bytes. Copied assets that keep a
                                  // fixed name (e.g. `cmaps/`) are keyed by Workbox revision instead.
                                  maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
                                  // Workbox's defaults, plus the `.br` twins BrotliCompressionPlugin emits: the service
                                  // worker requests the original URLs and the CDN transparently serves the Brotli copy,
                                  // so adding the twins to the precache as well would download every chunk twice.
                                  // Files Expensify Classic also serves at the root of expensify.com aren't needed offline and
                                  // are left out, because installing the worker there could save Classic's copy or fail on it.
                                  exclude: [/\.map$/, /^manifest.*\.js$/, /\.br$/, /^\.well-known\//, /^robots\.txt$/, /^favicon.*\.png$/],
                              }),
                          ]),
                    // Inject <link rel="prefetch/preload" /> into HTML.
                    // By convention we use ".prefetch" suffix for such chunks.
                    // See RspackPreloadPlugin.ts for why these presets can't use @vue/preload-webpack-plugin directly under Rspack.
                    new RspackPreloadPlugin({
                        rel: 'prefetch',
                        as: 'script',
                        fileWhitelist: [/(.+)\.prefetch(.*)\.js$/],
                        htmlPlugin: HtmlPlugin,
                    }),
                    // Files the app only needs after startup: the PDF.js worker, the heic-to chunk and the Lottie animations.
                    // A prefetch link in the head starts downloading while the page loads and shares bandwidth with the
                    // scripts the first render waits for, so these links are kept out of the head and prefetchDeferredAssets
                    // downloads them once the splash screen hides. Fetching them before the service worker has finished
                    // precaching lets PDFs, HEIC conversion and animations work offline on the first visit.
                    new RspackPreloadPlugin({
                        rel: 'prefetch',
                        as: 'script',
                        // heicTo is `heicTo.bundle.js` in development and `heicTo-<hash>.bundle.js` in production.
                        fileWhitelist: [/^pdf\.worker\.min\.[0-9a-f]+\.js$/, /^heicTo(-[0-9a-f]+)?\.bundle\.js$/],
                        htmlPlugin: HtmlPlugin,
                        deferred: true,
                    }),
                    new RspackPreloadPlugin({
                        rel: 'preload',
                        as: 'font',
                        fileWhitelist: [/^(?!.*seguiemj).*\.(woff2|ttf)$/],
                        htmlPlugin: HtmlPlugin,
                    }),
                    new RspackPreloadPlugin({
                        rel: 'prefetch',
                        as: 'fetch',
                        fileWhitelist: [/\.lottie$/],
                        htmlPlugin: HtmlPlugin,
                        deferred: true,
                    }),
                    new rspack.ProvidePlugin({process: 'process/browser'}),
                    new ModuleInitTimingPlugin(),
                    new rspack.EnvironmentPlugin({JEST_WORKER_ID: ''}),
                    new rspack.IgnorePlugin({
                        resourceRegExp: /^\.\/locale$/,
                        contextRegExp: /moment$/,
                    }),
                    ...(file === '.env.production' || file === '.env.staging'
                        ? [
                              new rspack.IgnorePlugin({
                                  resourceRegExp: /@welldone-software\/why-did-you-render/,
                              }),
                          ]
                        : []),
                    ...(platform === 'web' ? [new CustomVersionFilePlugin()] : []),
                    // Upload source maps to Sentry. @sentry/webpack-plugin is dynamically imported so dev
                    // config evaluation does not load webpack's deprecated compat exports under Bun.
                    ...(sentryWebpackPlugin
                        ? ([
                              sentryWebpackPlugin({
                                  authToken: process.env.SENTRY_AUTH_TOKEN,
                                  org: 'expensify',
                                  project: 'app',
                                  release: {
                                      name: releaseName,
                                      dist: buildNumber,
                                      create: true,
                                      setCommits: {auto: true},
                                      // Don't inject SENTRY_RELEASE into every chunk: the SDK only reads it as a
                                      // fallback, and setupSentry.ts passes `release` to Sentry.init explicitly.
                                      // If set to true, the app version is embedded into every chunk, so each version
                                      // bump changes the contenthash of every bundle and invalidates the entire cache.
                                      inject: false,
                                  },
                                  sourcemaps: {
                                      assets: './dist/**/*.{js,map}',
                                      filesToDeleteAfterUpload: './dist/**/*.map',
                                  },
                                  // Stamps every chunk so the SDK can tell our frames from injected ones at runtime.
                                  // Reported to the app as `__SENTRY_APPLICATION_KEY_STAMPED__` (see `source.define`).
                                  applicationKey: SENTRY_APPLICATION_KEY,
                                  debug: false,
                                  telemetry: false,
                              }),
                          ] as RspackPluginInstance[])
                        : []),
                    // This allows us to interactively inspect JS bundle contents, loader/plugin timings, and duplicate packages
                    ...(process.env.ANALYZE_BUNDLE === 'true' ? [new RsdoctorRspackPlugin()] : []),
                    // Writes a Brotli 11 twin (`foo.js` -> `foo.js.br`) beside every deployable text/bytecode asset, so the CDN
                    // can serve it instead of compressing with gzip on the fly: 25-30% fewer bytes over the wire.
                    ...(shouldCompressWithBrotli ? [new BrotliCompressionPlugin({test: /\.(?:js|css|html|svg|wasm|ttf)$/})] : []),
                );

                return afterShared;
            },
        },
    };
    /* eslint-enable @typescript-eslint/naming-convention */
};

export default getCommonConfiguration;
export {getDefineValues, getSharedConfiguration};
