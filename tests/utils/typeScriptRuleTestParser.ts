import type {Linter} from 'eslint';

/**
 * Uses the same TypeScript AST as Oxlint for rule fixtures. Babel supplies ESLint tokens, and
 * typescript-eslint's standalone scope manager tracks TypeScript bindings without a compiler.
 */
import {parse as parseBabel} from '@babel/eslint-parser';
import {analyze} from '@typescript-eslint/scope-manager';
import path from 'node:path';
import {parseSync, visitorKeys} from 'oxc-parser';

type RuleTestParserOptions = Linter.ParserOptions & {filePath?: string};
type LocatedNode = {type: string; start: number; end: number};

const JSX_EXTENSIONS = new Set(['.js', '.cjs', '.mjs', '.jsx', '.tsx']);
const NON_JSX_EXTENSIONS = new Set(['.ts', '.cts', '.mts']);

function getPosition(offset: number, lineStarts: number[]) {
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

function isLocatedNode(node: unknown): node is LocatedNode {
    return (
        typeof node === 'object' &&
        node !== null &&
        'type' in node &&
        typeof node.type === 'string' &&
        'start' in node &&
        typeof node.start === 'number' &&
        'end' in node &&
        typeof node.end === 'number'
    );
}

function addLocations(node: LocatedNode, lineStarts: number[]) {
    // ESLint requires locations in addition to the parser's UTF-16 offsets.
    Object.assign(node, {loc: {start: getPosition(node.start, lineStarts), end: getPosition(node.end, lineStarts)}});
    for (const key of visitorKeys[node.type] ?? []) {
        const value: unknown = Object.getOwnPropertyDescriptor(node, key)?.value;
        const children: unknown[] = Array.isArray(value) ? value : [value];
        for (const child of children) {
            if (isLocatedNode(child)) {
                addLocations(child, lineStarts);
            }
        }
    }
}

const typeScriptRuleTestParser = {
    meta: {name: 'expensify-rule-test-parser', version: '1.0.0'},
    parseForESLint(code: string, options: RuleTestParserOptions = {}) {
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
        const tokenized = parseBabel(code, {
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
        const ast = Object.assign(result.program, {tokens: tokenized.tokens, comments: tokenized.comments});
        addLocations(ast, lineStarts);

        return {
            ast,
            visitorKeys,
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The two ESTree packages declare different node types; the fixture suites exercise the Oxc nodes this scope manager visits.
            scopeManager: analyze(ast as unknown as Parameters<typeof analyze>[0], {
                sourceType: ast.sourceType,
                childVisitorKeys: visitorKeys,
                jsxPragma: null,
                jsxFragmentName: null,
            }),
        };
    },
} satisfies Linter.Parser;

export default typeScriptRuleTestParser;
