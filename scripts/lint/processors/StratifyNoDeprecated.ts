import {parse} from '@babel/parser';
import {file} from 'bun';

import type {ASTNode} from '../../utils/BabelASTUtils';
import type {LintMessage, ProcessorContext} from '../types';

import BabelASTUtils from '../../utils/BabelASTUtils';
import Processor from '../Processor';

const NO_DEPRECATED_RULE_ID = '@typescript-eslint/no-deprecated';
const NON_CHILD_KEYS = new Set(['loc', 'start', 'end', 'extra', 'comments', 'leadingComments', 'trailingComments', 'innerComments']);
const MEMBER_LIKE_TYPES = new Set(['MemberExpression', 'OptionalMemberExpression', 'TSQualifiedName']);
const NAMED_DECLARATION_TYPES = new Set(['FunctionDeclaration', 'ClassDeclaration', 'TSEnumDeclaration']);

function lineColumnToOffset(source: string, line: number, column: number): number {
    let lineStart = 0;
    for (let currentLine = 1; currentLine < line; currentLine++) {
        const nextNewline = source.indexOf('\n', lineStart);
        if (nextNewline < 0) {
            return -1;
        }
        lineStart = nextNewline + 1;
    }
    return lineStart + column - 1;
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

/** Names a declaration or a parameter binds, like `old` in `function f(old = 1)`. Destructured parameters are not covered. */
function getDeclaredIdentifiers(declaration: ASTNode): unknown[] {
    if (declaration.type === 'ExportNamedDeclaration' || declaration.type === 'ExportDefaultDeclaration') {
        return BabelASTUtils.isASTNode(declaration.declaration) ? getDeclaredIdentifiers(declaration.declaration) : [];
    }
    if (declaration.type === 'VariableDeclaration') {
        return Array.isArray(declaration.declarations) ? declaration.declarations.map((declarator) => (BabelASTUtils.isASTNode(declarator) ? declarator.id : null)) : [];
    }
    if (declaration.type === 'Identifier') {
        return [declaration];
    }
    if (declaration.type === 'AssignmentPattern') {
        return [declaration.left];
    }
    return NAMED_DECLARATION_TYPES.has(declaration.type) ? [declaration.id] : [];
}

/** Names whose shorthand use, like `{dep}`, can read a deprecated value: imports, and names this file declares with an `@deprecated` JSDoc. */
function getPossiblyDeprecatedNames(ast: ASTNode): Set<string> {
    const names = new Set<string>();
    const stack = [ast];
    for (let node = stack.pop(); node; node = stack.pop()) {
        const identifiers =
            node.type === 'ImportDeclaration' && Array.isArray(node.specifiers) ? node.specifiers.map((specifier) => (BabelASTUtils.isASTNode(specifier) ? specifier.local : null)) : [];
        if (hasDeprecatedJSDoc(node)) {
            identifiers.push(...getDeclaredIdentifiers(node));
        }
        for (const identifier of identifiers) {
            if (BabelASTUtils.isASTNode(identifier) && typeof identifier.name === 'string') {
                names.add(identifier.name);
            }
        }
        stack.push(...BabelASTUtils.children(node, NON_CHILD_KEYS));
    }
    return names;
}

/**
 * Whether the path ends on an object literal key like `{originalMessage: ...}`, which sets the property instead of reading it.
 * typescript-eslint never reported those. A shorthand `{dep}` also reads `dep`, so it is kept when `dep` may be deprecated.
 */
function isObjectLiteralWrite(path: ASTNode[], reportedName: string | null, loadPossiblyDeprecatedNames: () => ReadonlySet<string>): boolean {
    const key = path.at(-1);
    const property = path.at(-2);
    if (!key || property?.type !== 'ObjectProperty' || property.key !== key || property.computed === true || path.at(-3)?.type !== 'ObjectExpression') {
        return false;
    }
    // Drop only when the key is the name the finding reports. The CLI's columns count UTF-8 bytes, so non-ASCII text
    // earlier on the line can point at a different key.
    const keyName = key.type === 'Identifier' ? key.name : String(key.value);
    if (reportedName === null || keyName !== reportedName) {
        return false;
    }
    return property.shorthand !== true || !loadPossiblyDeprecatedNames().has(reportedName);
}

function getSymbolNameFromMessage(message: LintMessage): string | null {
    const match = /^`([^`]+)`/.exec(message.message);
    return match ? (match.at(1) ?? null) : null;
}

function toRuleIDSuffix(apiName: string): string {
    return apiName.trim().replaceAll(/[\s/]+/g, '_');
}

function stratifyMessages(messages: LintMessage[], source: string | null): LintMessage[] {
    const hasNoDeprecatedMessages = messages.some((message) => message.ruleID === NO_DEPRECATED_RULE_ID);
    const ast = source && hasNoDeprecatedMessages ? parseSourceOrNull(source) : null;
    let possiblyDeprecatedNames: Set<string> | undefined;
    const loadPossiblyDeprecatedNames = () => {
        possiblyDeprecatedNames ??= ast ? getPossiblyDeprecatedNames(ast) : new Set<string>();
        return possiblyDeprecatedNames;
    };

    return messages.flatMap((message) => {
        if (message.ruleID !== NO_DEPRECATED_RULE_ID) {
            return [message];
        }
        const path = source !== null && ast !== null ? findASTPathAtOffset(ast, lineColumnToOffset(source, message.line, message.column)) : null;
        if (path && isObjectLiteralWrite(path, getSymbolNameFromMessage(message), loadPossiblyDeprecatedNames)) {
            return [];
        }
        const top = path ? topOfMemberChain(path) : null;
        const apiName = (source !== null && top ? source.slice(top.start, top.end) : null) ?? getSymbolNameFromMessage(message);
        if (!apiName) {
            return [message];
        }
        return [{...message, ruleID: `${NO_DEPRECATED_RULE_ID}/${toRuleIDSuffix(apiName)}`}];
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
