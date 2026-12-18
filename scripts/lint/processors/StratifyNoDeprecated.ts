import {parse} from '@babel/parser';
import {file} from 'bun';

import type {ASTNode} from '../../utils/BabelASTUtils';
import type {LintMessage, ProcessorContext} from '../types';

import BabelASTUtils from '../../utils/BabelASTUtils';
import Processor from '../Processor';

const NO_DEPRECATED_RULE_ID = '@typescript-eslint/no-deprecated';
const NON_CHILD_KEYS = new Set(['loc', 'start', 'end', 'extra', 'comments', 'leadingComments', 'trailingComments', 'innerComments']);
const MEMBER_LIKE_TYPES = new Set(['MemberExpression', 'OptionalMemberExpression', 'TSQualifiedName']);
/**
 * For each node type, the key that holds the names it binds, like `id` in `function old() {}`.
 * `TSDeclareFunction` is an overload or a `declare function`.
 */
const DECLARED_NAME_KEYS = new Map([
    ['ImportDeclaration', 'specifiers'],
    ['ImportSpecifier', 'local'],
    ['ImportDefaultSpecifier', 'local'],
    ['ImportNamespaceSpecifier', 'local'],
    ['ExportNamedDeclaration', 'declaration'],
    ['ExportDefaultDeclaration', 'declaration'],
    ['VariableDeclaration', 'declarations'],
    ['TSParameterProperty', 'parameter'],
    ['FunctionDeclaration', 'id'],
    ['TSDeclareFunction', 'id'],
    ['ClassDeclaration', 'id'],
    ['TSEnumDeclaration', 'id'],
    ['TSModuleDeclaration', 'id'],
    ['TSImportEqualsDeclaration', 'id'],
    ['VariableDeclarator', 'id'],
    ['ArrayPattern', 'elements'],
    ['AssignmentPattern', 'left'],
    ['RestElement', 'argument'],
]);
/** Keys that hold what a node declares for the code inside it: block statements, switch cases, parameters, a catch binding and loop variables. */
const SCOPE_KEYS = ['body', 'consequent', 'params', 'param', 'init', 'left'];

/** Offset where each line starts, so each finding doesn't scan the file again from the top. */
function getLineStarts(source: string): number[] {
    const lineStarts = [0];
    for (let newline = source.indexOf('\n'); newline >= 0; newline = source.indexOf('\n', newline + 1)) {
        lineStarts.push(newline + 1);
    }
    return lineStarts;
}

function findASTPathAtOffset(root: ASTNode, offset: number): ASTNode[] | null {
    if (offset < 0 || offset < root.start || offset > root.end) {
        return null;
    }
    const path = [root];
    while (true) {
        const current = path.at(-1);
        if (!current) {
            return path;
        }
        let descended = false;
        for (const child of BabelASTUtils.children(current, NON_CHILD_KEYS)) {
            if (offset >= child.start && offset <= child.end) {
                path.push(child);
                descended = true;
                break;
            }
        }
        if (!descended) {
            return path;
        }
    }
}

function topOfMemberChain(path: ASTNode[]): ASTNode {
    let topIndex = path.length - 1;
    while (topIndex > 0 && MEMBER_LIKE_TYPES.has(path.at(topIndex - 1)?.type ?? '')) {
        topIndex--;
    }
    const top = path.at(topIndex);
    if (!top) {
        throw new Error('empty AST path');
    }
    return top;
}

function parseSourceOrNull(source: string): ASTNode | null {
    try {
        const parsed: unknown = parse(source, {sourceType: 'module', plugins: ['typescript', 'jsx']});
        return BabelASTUtils.isASTNode(parsed) ? parsed : null;
    } catch {
        return null;
    }
}

function hasDeprecatedJSDoc(node: ASTNode): boolean {
    const comments = node.leadingComments;
    return (
        Array.isArray(comments) &&
        comments.some(
            (comment) =>
                BabelASTUtils.isRecord(comment) &&
                comment.type === 'CommentBlock' &&
                typeof comment.value === 'string' &&
                comment.value.startsWith('*') &&
                comment.value.includes('@deprecated'),
        )
    );
}

/** Names a declaration, parameter or destructuring pattern binds, like `old` in `function f({old = 1})`. */
function getDeclaredNames(declaration: ASTNode): string[] {
    if (declaration.type === 'Identifier') {
        return typeof declaration.name === 'string' ? [declaration.name] : [];
    }
    if (declaration.type === 'ObjectPattern' && Array.isArray(declaration.properties)) {
        return declaration.properties.flatMap((property) => {
            const target: unknown = BabelASTUtils.isRecord(property) && property.type === 'ObjectProperty' ? property.value : property;
            return BabelASTUtils.isASTNode(target) ? getDeclaredNames(target) : [];
        });
    }
    const nameKey = DECLARED_NAME_KEYS.get(declaration.type);
    const named: unknown = nameKey ? declaration[nameKey] : null;
    return (Array.isArray(named) ? named : [named]).flatMap((node) => (BabelASTUtils.isASTNode(node) ? getDeclaredNames(node) : []));
}

/** Imports and names declared with an `@deprecated` JSDoc, whose shorthand use like `{dep}` may read a deprecated value. */
function getPossiblyDeprecatedNames(ast: ASTNode, source: string): Set<string> {
    const names = new Set<string>();
    // Imports are top-level, so only walk deeper when the file mentions `@deprecated`.
    const shouldWalkDeep = source.includes('@deprecated');
    const stack = [ast];
    for (let node = stack.pop(); node; node = stack.pop()) {
        if (node.type === 'ImportDeclaration' || hasDeprecatedJSDoc(node)) {
            for (const name of getDeclaredNames(node)) {
                names.add(name);
            }
        }
        if (shouldWalkDeep || node.type === 'File' || node.type === 'Program') {
            stack.push(...BabelASTUtils.children(node, NON_CHILD_KEYS));
        }
    }
    return names;
}

/** Whether a scope around the end of the path declares `name`, so a shorthand `{name}` there doesn't read a global like `window.status`. */
function isDeclaredAround(path: ASTNode[], name: string): boolean {
    return path.some((node) =>
        SCOPE_KEYS.some((key) => {
            const value: unknown = node[key];
            // Outside parameter lists a bare identifier is a read, like `status` in `status && {status}`.
            const declaresIdentifiers = key === 'params' || key === 'param';
            return (Array.isArray(value) ? value : [value]).some(
                (declaration) => BabelASTUtils.isASTNode(declaration) && (declaresIdentifiers || declaration.type !== 'Identifier') && getDeclaredNames(declaration).includes(name),
            );
        }),
    );
}

/**
 * Whether the path ends on an object literal key like `{originalMessage: ...}`, which sets the property instead of reading it.
 * A shorthand `{dep}` also reads `dep`, so it counts as a read when `dep` may be deprecated or is a global the file doesn't declare.
 */
function isObjectLiteralWrite(path: ASTNode[], loadPossiblyDeprecatedNames: () => ReadonlySet<string>): boolean {
    const key = path.at(-1);
    const property = path.at(-2);
    if (property?.type !== 'ObjectProperty' || property.key !== key || property.computed === true || path.at(-3)?.type !== 'ObjectExpression') {
        return false;
    }
    if (property.shorthand !== true || typeof key?.name !== 'string') {
        return true;
    }
    return !loadPossiblyDeprecatedNames().has(key.name) && isDeclaredAround(path, key.name);
}

function getSymbolNameFromMessage(message: LintMessage): string | null {
    const match = /^`([^`]+)`/.exec(message.message);
    return match ? (match.at(1) ?? null) : null;
}

function toRuleIDSuffix(apiName: string): string {
    return apiName.trim().replaceAll(/[\s/]+/g, '_');
}

function stratifyMessages(messages: LintMessage[], source: string | null): LintMessage[] {
    const text = source ?? '';
    const hasNoDeprecatedMessages = messages.some((message) => message.ruleID === NO_DEPRECATED_RULE_ID);
    const ast = text && hasNoDeprecatedMessages ? parseSourceOrNull(text) : null;
    const lineStarts = ast ? getLineStarts(text) : [];
    let possiblyDeprecatedNames: Set<string> | undefined;
    const loadPossiblyDeprecatedNames = () => {
        possiblyDeprecatedNames ??= ast ? getPossiblyDeprecatedNames(ast, text) : new Set<string>();
        return possiblyDeprecatedNames;
    };

    return messages.flatMap((message) => {
        if (message.ruleID !== NO_DEPRECATED_RULE_ID) {
            return [message];
        }
        // oxlint reports line 0 when a finding has no position, and `.at(-1)` would read the last line instead.
        const lineStart = message.line > 1 ? (lineStarts.at(message.line - 1) ?? -1) : 0;
        const offset = lineStart < 0 ? -1 : lineStart + message.column - 1;
        const path = ast ? findASTPathAtOffset(ast, offset) : null;
        // CLI columns count UTF-8 bytes and editor columns count UTF-16 units, so after non-ASCII text the offset can
        // land on the wrong node. Keep those findings.
        if (path && Buffer.byteLength(text.slice(lineStart, offset)) === offset - lineStart && isObjectLiteralWrite(path, loadPossiblyDeprecatedNames)) {
            return [];
        }
        const top = path ? topOfMemberChain(path) : null;
        const apiName = top ? text.slice(top.start, top.end) : getSymbolNameFromMessage(message);
        return apiName ? [{...message, ruleID: `${NO_DEPRECATED_RULE_ID}/${toRuleIDSuffix(apiName)}`}] : [message];
    });
}

/**
 * Rewrite `@typescript-eslint/no-deprecated` into per-API rule IDs so the
 * ratchet can tighten each deprecated symbol independently, and drop findings
 * on object literal keys. Only files that actually carry a `no-deprecated` message are re-parsed.
 */
class StratifyNoDeprecated extends Processor {
    readonly name = 'stratify-no-deprecated';

    process(messages: LintMessage[], context: ProcessorContext): Promise<LintMessage[]> {
        return stratifyNoDeprecated(messages, context.sources);
    }
}

async function stratifyNoDeprecated(messages: LintMessage[], sources?: ReadonlyMap<string, string>): Promise<LintMessage[]> {
    const filesNeedingSource = new Set<string>();
    for (const message of messages) {
        if (message.ruleID === NO_DEPRECATED_RULE_ID) {
            filesNeedingSource.add(message.filePath);
        }
    }
    if (filesNeedingSource.size === 0) {
        return messages;
    }

    const fileSources = new Map<string, string | null>();
    await Promise.all(
        [...filesNeedingSource].map(async (filename) => {
            try {
                fileSources.set(filename, sources?.get(filename) ?? (await file(filename).text()));
            } catch {
                fileSources.set(filename, null);
            }
        }),
    );

    const byFile = new Map<string, LintMessage[]>();
    for (const message of messages) {
        const list = byFile.get(message.filePath) ?? [];
        list.push(message);
        byFile.set(message.filePath, list);
    }

    const rewritten: LintMessage[] = [];
    for (const [filename, fileMessages] of byFile) {
        rewritten.push(...stratifyMessages(fileMessages, fileSources.get(filename) ?? null));
    }
    return rewritten;
}

export default StratifyNoDeprecated;
export {NO_DEPRECATED_RULE_ID, stratifyMessages, stratifyNoDeprecated, toRuleIDSuffix};
