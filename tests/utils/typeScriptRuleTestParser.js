/**
 * Uses the same TypeScript AST as Oxlint for rule fixtures. Babel supplies ESLint tokens, and
 * typescript-eslint's standalone scope manager tracks TypeScript bindings without a compiler.
 */
const path = require('node:path');
const babelParser = require('@babel/eslint-parser');
const {analyze} = require('@typescript-eslint/scope-manager');
const {parseSync, visitorKeys} = require('oxc-parser');

const JSX_EXTENSIONS = new Set(['.js', '.cjs', '.mjs', '.jsx', '.tsx']);
const NON_JSX_EXTENSIONS = new Set(['.ts', '.cts', '.mts']);

function getPosition(offset, lineStarts) {
    let low = 0;
    let high = lineStarts.length;
    while (low + 1 < high) {
        const middle = Math.floor((low + high) / 2);
        if (lineStarts[middle] <= offset) {
            low = middle;
        } else {
            high = middle;
        }
    }
    return {line: low + 1, column: offset - lineStarts[low]};
}

function addLocations(node, lineStarts) {
    // ESLint requires locations in addition to the parser's UTF-16 offsets.
    Object.assign(node, {loc: {start: getPosition(node.start, lineStarts), end: getPosition(node.end, lineStarts)}});
    for (const key of visitorKeys[node.type] ?? []) {
        const children = Array.isArray(node[key]) ? node[key] : [node[key]];
        for (const child of children) {
            if (child) {
                addLocations(child, lineStarts);
            }
        }
    }
}

module.exports = {
    meta: {name: 'expensify-rule-test-parser', version: '1.0.0'},
    parseForESLint(code, options) {
        const extension = path.extname(options.filePath ?? '').toLowerCase();
        const jsx = JSX_EXTENSIONS.has(extension) || (!NON_JSX_EXTENSIONS.has(extension) && options.ecmaFeatures?.jsx === true);
        const filePath = options.filePath ?? (jsx ? 'fixture.tsx' : 'fixture.ts');
        const result = parseSync(filePath, code, {
            lang: jsx ? 'tsx' : 'ts',
            sourceType: options.sourceType,
            range: true,
            preserveParens: false,
        });
        if (result.errors.length > 0) {
            throw new SyntaxError(result.errors.map((error) => error.message).join('\n'));
        }

        // Only Oxc validates syntax. Babel supplies tokens and comments without applying App transforms.
        const tokenized = babelParser.parse(code, {
            ...options,
            filePath,
            requireConfigFile: false,
            ecmaFeatures: {...options.ecmaFeatures, jsx},
            babelOptions: {
                babelrc: false,
                configFile: false,
                parserOpts: {
                    plugins: ['typescript', ...(jsx ? ['jsx'] : []), 'decorators', 'decoratorAutoAccessors', 'deferredImportEvaluation'],
                    errorRecovery: true,
                },
            },
        });

        const lineStarts = [0];
        for (const match of code.matchAll(/\r\n|[\n\r\u2028\u2029]/g)) {
            lineStarts.push(match.index + match[0].length);
        }
        const ast = result.program;
        addLocations(ast, lineStarts);
        ast.tokens = tokenized.tokens;
        ast.comments = tokenized.comments;

        return {
            ast,
            visitorKeys,
            scopeManager: analyze(ast, {sourceType: ast.sourceType, childVisitorKeys: visitorKeys, jsxPragma: null, jsxFragmentName: null}),
        };
    },
};
