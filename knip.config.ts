/* eslint-disable hosted/naming-convention -- the keys are file extensions and workspace paths, not identifiers */
import type {KnipConfig, KnipConfiguration} from 'knip';

// Identity compilers for React Native's platform-suffixed files. They are plain TypeScript already, so nothing is
// transformed: registering the extensions teaches knip's resolver to try `Foo.web.ts`, `Foo.native.tsx`, etc. when a
// bare `Foo.ts` doesn't exist, like TypeScript's `moduleSuffixes` and the Rsbuild / Re.Pack platform resolution do.
const identity = (source: string) => source;
const platformCompilers: KnipConfiguration['compilers'] = {
    '.web.ts': identity,
    '.web.tsx': identity,
    '.native.ts': identity,
    '.native.tsx': identity,
    '.ios.ts': identity,
    '.ios.tsx': identity,
    '.android.ts': identity,
    '.android.tsx': identity,
};

const config: KnipConfig = {
    include: ['nsExports', 'nsTypes'],
    workspaces: {
        '.': {
            entry: [
                'index.js',
                'wdyr.ts',
                'src/App.tsx',
                'src/HybridAppHandler.tsx',
                'scripts/**/*.{js,mjs,ts}',
                'web/proxy.ts',
                'web/service-worker.ts',
                'config/rsbuild/**/*.{js,mjs,cjs,ts}',
                'config/repack/**/*.{js,mjs,ts}',
                '.github/scripts/**/*.ts',
                'tests/tooling/**/*.ts',
                '.github/actions/javascript/**/*.ts',
                'tests/globals.d.ts',
                'src/types/modules/react-native-web-augmentation.ts',
                '.storybook/**/*.{js,ts,tsx}',
                'config/babel/oxcJestTransformer.js',
                'react-native.config.js',
                'rock.config.mjs',
                'rspack.config.mjs',
                'tests/perf-test/**/*.perf-test.{ts,tsx}',
                'tests/perf-test/setupAfterEnv.ts',
                'tests/perf-local/**/*.perf-local.ts',
                'jest/TimezoneEnvironment.ts',
                'jest/dependencyExtractor.ts',
            ],
            project: [
                'src/**/*.{js,jsx,ts,tsx}',
                'tests/**/*.{js,jsx,ts,tsx}',
                '__mocks__/**/*.{js,jsx,ts,tsx}',
                'web/**/*.{js,jsx,ts,tsx}',
                'config/**/*.{js,mjs,ts,tsx}',
                'scripts/**/*.{js,ts}',
                'jest/**/*.{js,ts}',
                '.storybook/**/*.{js,ts,tsx}',
                '.github/actions/javascript/**/*.ts',
            ],
            ignore: ['.github/actions/**/index.js', 'web/snippets/gib.js', 'web/cloudflare-worker/**'],
            rsbuild: {
                config: ['config/rsbuild/rsbuild.config.ts', '.storybook/rsbuild.config.ts'],
            },
            babel: {
                config: ['babel.config.js'],
            },
            jest: {
                config: ['jest.config.js'],
            },
            storybook: {
                config: ['.storybook/main.ts'],
            },
        },
        'modules/ExpensifyNitroUtils': {
            bun: false,
        },
        'server/victory-chart-renderer': {
            bun: false,
            entry: ['src/bootstrap.tsx', 'tests/**/*.test.ts'],
            project: ['src/**/*.{ts,tsx}', 'scripts/**/*.ts', 'tests/**/*.{ts,tsx}'],
        },
    },
    ignoreDependencies: [
        'focus-trap',
        'react-native-quick-crypto',
        'react-native-quick-base64',
        'react-native-vision-camera-worklets',
        '@babel/plugin-proposal-private-methods',
        '@babel/plugin-proposal-private-property-in-object',
        '@babel/plugin-transform-export-namespace-from',
        'babel-plugin-module-resolver',
        'babel-plugin-transform-remove-console',
        'html-entities',
        '@fullstory/babel-plugin-react-native',
        '@fullstory/babel-plugin-annotate-react',
        'eslint-plugin-es',
        'shellcheck',
        'tsrs',
        // The typescript-eslint patches load the classic compiler from installed packages that Knip does not scan.
        '@typescript/typescript6',
        'patch-package',
        'diff-so-fancy',
        '@babel/plugin-proposal-class-properties',
        '@react-native/assets-registry',
        // Imported directly by `.web` files but not listed in package.json `dependencies`, so knip would report them as
        // unlisted. `@dnd-kit/utilities` is installed by `@dnd-kit/core`, `/modifiers` and `/sortable`, `react-pdf` by
        // `react-fast-pdf`, and `pdfjs-dist` by `react-pdf`; `pdfjs-dist` is in package.json only under `overrides`.
        '@dnd-kit/utilities',
        'pdfjs-dist',
        'react-pdf',
    ],
    ignoreBinaries: ['mkcert', 'openssl', 'xdg-open', 'ruby'],
    ignoreUnresolved: ['./jest/TimezoneEnvironment.ts'],
    ignoreIssues: {
        'rock.config.mjs': ['unlisted'],
        'src/libs/SearchParser/searchParser.js': ['exports'],
        'src/libs/SearchParser/autocompleteParser.js': ['exports'],
        'src/libs/actions/connections/Digits.ts': ['exports'],
        'src/libs/actions/connections/FreshBooks.ts': ['exports'],
    },
    compilers: platformCompilers,
};

export default config;
