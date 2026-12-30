import * as ts from 'tsrs/ast';
import * as factory from 'tsrs/ast/factory';
// eslint-disable-next-line rulesdir/no-api-in-views -- This is the local compiler API, not the app's network API.
import {API as TsrsApi, flattenDiagnosticMessage, isRemoteNode} from 'tsrs/async';

const taggedTemplateRawText = new WeakMap<ts.NoSubstitutionTemplateLiteral, string>();

function getTaggedTemplateWithoutSubstitutions(node: ts.Node): ts.NoSubstitutionTemplateLiteral | undefined {
    return ts.isTaggedTemplateExpression(node) && ts.isNoSubstitutionTemplateLiteral(node.template) ? node.template : undefined;
}

function getTaggedTemplatesWithoutSubstitutions(node: ts.Node): ts.NoSubstitutionTemplateLiteral[] {
    const templates: ts.NoSubstitutionTemplateLiteral[] = [];
    const visit = (child: ts.Node): void => {
        const template = getTaggedTemplateWithoutSubstitutions(child);
        if (template) {
            templates.push(template);
        }
        child.forEachChild(visit);
    };
    visit(node);
    return templates;
}

/**
 * Actions that can be taken when visiting a node in a transformer.
 */
enum TransformerAction {
    /** Keep the existing node unchanged and continue visiting its children */
    Continue = 'continue',

    /** First recurse into children to transform them, then replace with the provided node/callback result */
    Replace = 'replace',

    /** Remove the node entirely and stop visiting its children */
    Remove = 'remove',
}

type TransformerResult = {action: TransformerAction.Continue} | {action: TransformerAction.Replace; newNode: (transformedChildNode: ts.Node) => ts.Node} | {action: TransformerAction.Remove};

type SourceFileTransformer = (sourceFile: ts.SourceFile) => ts.SourceFile;

function createPropertyAssignment(name: string | ts.PropertyName, initializer: ts.Expression): ts.PropertyAssignment {
    return factory.createPropertyAssignment(undefined, typeof name === 'string' ? factory.createIdentifier(name) : name, undefined, undefined, initializer);
}

/**
 * Walk up the AST from a given node and return the nearest ancestor that matches a predicate.
 *
 * @param node The starting node.
 * @param predicate A function that returns true for the desired ancestor type.
 * @returns The nearest matching ancestor node, or undefined if none found.
 */
function findAncestor<T extends ts.Node>(node: ts.Node, predicate: (n: ts.Node) => n is T): T | undefined {
    let current: ts.Node | undefined = node.parent;
    while (current) {
        if (predicate(current)) {
            return current;
        }
        current = current.parent;
    }
    return undefined;
}

/**
 * Get the number of leading spaces on the line where a node starts.
 *
 * @param node The node to check.
 * @param sourceFile The source file containing the node.
 * @returns The number of leading spaces (or tabs, each counted as one character).
 */
function getIndentationOfNode(node: ts.Node, sourceFile: ts.SourceFile): number {
    const lineStarts = sourceFile.getLineStarts();
    const lineAndChar = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
    const lineNumber = lineAndChar.line;

    if (lineNumber < 0 || lineNumber >= lineStarts.length) {
        throw new Error(`Invalid line number ${lineNumber} for node in source file with ${lineStarts.length} lines`);
    }

    const lineStart = lineStarts.at(lineNumber);
    if (lineStart === undefined) {
        throw new Error(`Could not get line start for line ${lineNumber}`);
    }

    let leadingSpaces = 0;
    let currentPos = lineStart;

    while (currentPos < sourceFile.text.length) {
        const char = sourceFile.text[currentPos];
        if (char === ' ' || char === '\t') {
            leadingSpaces++;
            currentPos++;
        } else {
            break;
        }
    }

    return leadingSpaces;
}

/**
 * Adds a default import statement to the provided SourceFile.
 */
function addImport(sourceFile: ts.SourceFile, identifierName: string, modulePath: string, isTypeOnly = false): ts.SourceFile {
    // Check if the import already exists
    for (const statement of sourceFile.statements) {
        if (ts.isImportDeclaration(statement) && statement.importClause) {
            const importClause = statement.importClause;
            // Check for default import with matching name and module path
            const isExistingImportTypeOnly = importClause.phaseModifier === ts.SyntaxKind.TypeKeyword;
            if (
                importClause.name?.text === identifierName &&
                statement.moduleSpecifier &&
                ts.isStringLiteral(statement.moduleSpecifier) &&
                statement.moduleSpecifier.text === modulePath &&
                isExistingImportTypeOnly === isTypeOnly
            ) {
                return sourceFile; // Import already exists, return unchanged
            }
        }
    }

    const phaseModifier = isTypeOnly ? ts.SyntaxKind.TypeKeyword : undefined;
    const newImport = factory.createImportDeclaration(
        undefined,
        factory.createImportClause(phaseModifier, factory.createIdentifier(identifierName), undefined),
        factory.createStringLiteral(modulePath, ts.TokenFlags.None),
    );

    // Find the index of the last import declaration
    let lastImportIndex = -1;
    for (let i = sourceFile.statements.length - 1; i >= 0; i--) {
        if (ts.isImportDeclaration(sourceFile.statements[i])) {
            lastImportIndex = i;
            break;
        }
    }

    const updatedStatements = factory.createNodeArray([...sourceFile.statements.slice(0, lastImportIndex + 1), newImport, ...sourceFile.statements.slice(lastImportIndex + 1)]);

    return factory.updateSourceFile(sourceFile, updatedStatements, sourceFile.endOfFileToken);
}

/**
 * Custom type for expressions that have both 'expression' and 'type' properties.
 * This is useful for satisfies expressions and type assertions.
 */
type ExpressionWithType = ts.Node & {
    expression: ts.Expression;
    type: ts.TypeNode;
};

/**
 * Finds the node that is exported as the default export.
 * Returns null if not found.
 */
function findDefaultExport(sourceFile: ts.SourceFile): ts.Node | null {
    for (const statement of sourceFile.statements) {
        if (ts.isExportAssignment(statement) && !statement.isExportEquals) {
            return statement.expression;
        }

        if (ts.isExportDeclaration(statement) && statement.exportClause && ts.isNamedExports(statement.exportClause)) {
            for (const element of statement.exportClause.elements) {
                if (element.name.text === 'default') {
                    return element.name;
                }
            }
        }
    }

    return null;
}

/**
 * Resolves the identifier name to its declaration node within the source file.
 */
function resolveDeclaration(name: string, sourceFile: ts.SourceFile): ts.Node | null {
    for (const statement of sourceFile.statements) {
        if (ts.isVariableStatement(statement)) {
            for (const decl of statement.declarationList.declarations) {
                if (ts.isIdentifier(decl.name) && decl.name.text === name) {
                    return decl;
                }
            }
        }

        if (ts.isFunctionDeclaration(statement) && statement.name?.text === name) {
            return statement;
        }

        if (ts.isClassDeclaration(statement) && statement.name?.text === name) {
            return statement;
        }
    }

    return null;
}

/**
 * Extracts the identifier name from various expression types.
 * Handles cases like:
 * - Simple identifier: `translations`
 * - Satisfies expression: `translations satisfies SomeType`
 * - As expression: `translations as SomeType`
 * - Parenthesized expression: `(translations)`
 * - Type assertion: `<SomeType>translations`
 */
function extractIdentifierFromExpression(node: ts.Node): string | null {
    // Direct identifier
    if (ts.isIdentifier(node)) {
        return node.text;
    }

    if (ts.isSatisfiesExpression(node)) {
        return extractIdentifierFromExpression(node.expression);
    }

    // As expression: `translations as SomeType`
    if (ts.isAsExpression(node)) {
        return extractIdentifierFromExpression(node.expression);
    }

    // Parenthesized expression: `(translations)`
    if (ts.isParenthesizedExpression(node)) {
        return extractIdentifierFromExpression(node.expression);
    }

    // Type assertion: `<SomeType>translations`
    if (ts.isTypeAssertion(node)) {
        return extractIdentifierFromExpression(node.expression);
    }

    return null;
}

/**
 * Extracts the key name from a TypeScript property assignment or method declaration node.
 * Handles cases like:
 * - Property assignment: `key: value` -> "key"
 * - String literal property: `"key": value` -> "key"
 * - Method declaration: `key() { ... }` -> "key"
 *
 * @param node The PropertyAssignment or MethodDeclaration node to extract the key from
 * @returns The key name as a string, or undefined if the key cannot be extracted
 */
function extractKeyFromPropertyNode(node: ts.PropertyAssignment | ts.MethodDeclaration): string | undefined {
    if (ts.isPropertyAssignment(node)) {
        if (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) {
            return node.name.text;
        }
    } else if (ts.isMethodDeclaration(node) && ts.isIdentifier(node.name)) {
        return node.name.text;
    }
    return undefined;
}

function isFunctionValuedProperty(node: ts.PropertyAssignment): boolean {
    return ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer);
}

/**
 * Build a dot-notation path from a node by traversing up the AST to find property assignments.
 * Useful for building paths like "common.save" from a string literal node.
 */
function buildDotNotationPath(node: ts.Node, rootNode?: ts.Node): string | null {
    const pathParts: string[] = [];
    let current: ts.Node | undefined = node;

    // Traverse up the tree until we reach the root node or source file
    while (current && current !== rootNode && !ts.isSourceFile(current)) {
        if (ts.isPropertyAssignment(current)) {
            const key = extractKeyFromPropertyNode(current);
            if (key) {
                if (isFunctionValuedProperty(current)) {
                    pathParts.length = 0;
                }
                pathParts.unshift(key);
            }
        }
        current = current.parent;
    }

    return pathParts.length > 0 ? pathParts.join('.') : null;
}

/**
 * Parse a code string back to a TypeScript expression.
 * Useful for converting serialized expressions back to AST nodes.
 * @disclaimer This is intended to work only for single expressions of code, not entire files or multiple statements.
 */
async function parseCodeStringToAST(codeString: string, api: TsrsApi): Promise<ts.Expression> {
    const fileName = 'temp.ts';
    const sourceText = `const temp = ${codeString};`;
    const {diagnostics} = await api.transpileModule(sourceText, {fileName, reportDiagnostics: true});
    const diagnostic = diagnostics?.at(0);
    if (diagnostic) {
        throw new Error(`Malformed code string: ${codeString}\n${flattenDiagnosticMessage(diagnostic, '\n')}`);
    }

    await using lease = await api.createSourceFile(fileName, sourceText);
    const tempStatement = lease.sourceFile.statements.at(0);
    if (!tempStatement || !ts.isVariableStatement(tempStatement)) {
        throw new Error(`Malformed code string: ${codeString}`);
    }
    const declaration = tempStatement.declarationList.declarations.at(0);
    if (!declaration?.initializer) {
        throw new Error(`No initializer found in code string: ${codeString}`);
    }

    // Synthesized clones lose source spelling, which template tags can observe through strings.raw.
    const clone = ts.getSynthesizedDeepClone(declaration.initializer);
    const originalTemplates = getTaggedTemplatesWithoutSubstitutions(declaration.initializer);
    const clonedTemplates = getTaggedTemplatesWithoutSubstitutions(clone);
    for (const [index, template] of originalTemplates.entries()) {
        const clonedTemplate = clonedTemplates.at(index);
        if (clonedTemplate) {
            taggedTemplateRawText.set(clonedTemplate, template.getText());
        }
    }
    return clone;
}

/**
 * Create a visitor function for ts.visitEachChild that builds dot-notation paths.
 */
function createPathAwareVisitor<T>(visitWithPath: (node: ts.Node, path: string) => T, currentPath: string): (child: ts.Node) => T {
    return (child: ts.Node) => {
        let childPath = currentPath;

        // If the child is a property assignment, update the path
        if (ts.isPropertyAssignment(child)) {
            const propName = extractKeyFromPropertyNode(child);
            if (propName) {
                childPath = currentPath ? `${currentPath}.${propName}` : propName;
            }
        }

        return visitWithPath(child, childPath);
    };
}

/**
 * Create a path-aware transformer that provides clear action-based control over node transformation.
 * Makes transformer logic more explicit and easier to understand.
 */
function createPathAwareTransformer(visitor: (node: ts.Node, path: string) => TransformerResult): SourceFileTransformer {
    const visitWithPath = (node: ts.Node, currentPath = ''): ts.Node | undefined => {
        const result = visitor(node, currentPath);
        if (result.action === TransformerAction.Remove) {
            return undefined;
        }

        const transformedNode = ts.visitEachChild(node, createPathAwareVisitor(visitWithPath, currentPath));
        if (result.action === TransformerAction.Replace) {
            return result.newNode(transformedNode);
        }

        // Continue, leaving the existing node unchanged
        return transformedNode;
    };

    return (sourceFile: ts.SourceFile) => {
        const visitedNode = ts.visitNode(sourceFile, visitWithPath);
        return visitedNode && ts.isSourceFile(visitedNode) ? visitedNode : sourceFile;
    };
}

/**
 * Check if a dot-notation path exists in an object literal expression.
 *
 * @param objectLiteral The object literal expression to search in
 * @param dotNotationPath The path to look for (e.g., "common.save" or "errors.generic")
 * @returns true if the path exists, false otherwise
 * @disclaimer This does not handle computed properties.
 */
function objectHas(objectLiteral: ts.ObjectLiteralExpression, dotNotationPath: string): boolean {
    const pathParts = dotNotationPath.split('.');
    let currentNode: ts.ObjectLiteralExpression = objectLiteral;

    // Traverse the path parts to see if the full path exists
    for (const pathPart of pathParts) {
        let found = false;

        for (const property of currentNode.properties) {
            if (ts.isPropertyAssignment(property)) {
                const propertyKey = extractKeyFromPropertyNode(property);
                if (propertyKey === pathPart) {
                    // Found this path part
                    if (pathPart === pathParts.at(-1)) {
                        // This is the final path part - we found the complete path
                        return true;
                    }

                    // Continue traversing - check if the next level is an object
                    if (ts.isObjectLiteralExpression(property.initializer)) {
                        currentNode = property.initializer;
                        found = true;
                        break;
                    } else {
                        // Next level is not an object, so path doesn't exist
                        return false;
                    }
                }
            }
        }

        if (!found) {
            // Didn't find this path part
            return false;
        }
    }

    return false; // Shouldn't reach here, but just in case
}

/**
 * Injects a value into a deeply nested object structure based on a dot-notation path.
 * Creates the nested structure if it doesn't exist, and returns a new ObjectLiteralExpression.
 *
 * @param objectLiteral - The ObjectLiteralExpression to inject the value into
 * @param dotPath - The dot-notation path (e.g., "manualTest.simple.deep")
 * @param value - The value to inject at the end of the path
 * @returns New ObjectLiteralExpression with the injected value
 */
function injectDeepObjectValue(objectLiteral: ts.ObjectLiteralExpression, dotPath: string, value: ts.Expression): ts.ObjectLiteralExpression {
    if (!dotPath) {
        throw new Error(`Invalid path: empty path provided`);
    }

    const pathParts = dotPath.split('.');

    // Check for empty parts anywhere in the path
    if (pathParts.some((part) => !part)) {
        throw new Error(`Invalid path: empty key found in path "${dotPath}"`);
    }

    const topLevelKey = pathParts.at(0);
    if (!topLevelKey) {
        throw new Error(`Invalid path: empty key found in path "${dotPath}"`);
    }

    const remainingPath = pathParts.slice(1).join('.');

    // Check if top-level key already exists
    const existingProperty = objectLiteral.properties.find(
        (prop): prop is ts.PropertyAssignment => ts.isPropertyAssignment(prop) && ts.isIdentifier(prop.name) && prop.name.text === topLevelKey,
    );

    if (existingProperty) {
        // Key exists - we need to recursively inject into the existing structure
        if (!remainingPath) {
            // This is the final key, replace the existing value
            const updatedProperty = createPropertyAssignment(topLevelKey, value);
            const updatedProperties = objectLiteral.properties.map((prop) => (prop === existingProperty ? updatedProperty : prop));
            return factory.createObjectLiteralExpression(updatedProperties);
        }

        // Recursively inject into the existing nested structure
        // Handle both direct ObjectLiteralExpression and SatisfiesExpression wrapping an object
        let nestedObject: ts.ObjectLiteralExpression | undefined;
        let satisfiesType: ts.TypeNode | undefined;

        if (ts.isObjectLiteralExpression(existingProperty.initializer)) {
            nestedObject = existingProperty.initializer;
        } else if (ts.isSatisfiesExpression(existingProperty.initializer) && ts.isObjectLiteralExpression(existingProperty.initializer.expression)) {
            nestedObject = existingProperty.initializer.expression;
            satisfiesType = existingProperty.initializer.type;
        }

        if (!nestedObject) {
            throw new Error(`Cannot inject into path "${dotPath}": property "${topLevelKey}" exists but is not an object`);
        }

        const updatedNestedObject = injectDeepObjectValue(nestedObject, remainingPath, value);

        // Re-wrap with satisfies if it was originally wrapped
        const finalValue = satisfiesType ? factory.createSatisfiesExpression(updatedNestedObject, satisfiesType) : updatedNestedObject;

        const updatedProperty = createPropertyAssignment(topLevelKey, finalValue);
        const updatedProperties = objectLiteral.properties.map((prop) => (prop === existingProperty ? updatedProperty : prop));
        return factory.createObjectLiteralExpression(updatedProperties);
    }

    // Key doesn't exist - create new nested structure
    if (!remainingPath) {
        // This is a direct property, just add it
        const newProperty = createPropertyAssignment(topLevelKey, value);
        return factory.createObjectLiteralExpression([...objectLiteral.properties, newProperty]);
    }

    // Create nested structure recursively by creating an empty object and injecting into it
    const emptyNestedObject = factory.createObjectLiteralExpression([]);
    const nestedObjectWithValue = injectDeepObjectValue(emptyNestedObject, remainingPath, value);
    const newProperty = createPropertyAssignment(topLevelKey, nestedObjectWithValue);

    // Return new ObjectLiteralExpression with the added property
    return factory.createObjectLiteralExpression([...objectLiteral.properties, newProperty]);
}

/**
 * Recursively check if a binary expression represents string concatenation
 */
function isStringConcatenationChain(node: ts.BinaryExpression): boolean {
    // Only check + operators
    if (node.operatorToken.kind !== ts.SyntaxKind.PlusToken) {
        return false;
    }

    // If either operand is a string literal or template, this is string concatenation
    if (
        ts.isStringLiteral(node.left) ||
        ts.isTemplateExpression(node.left) ||
        ts.isNoSubstitutionTemplateLiteral(node.left) ||
        ts.isStringLiteral(node.right) ||
        ts.isTemplateExpression(node.right) ||
        ts.isNoSubstitutionTemplateLiteral(node.right)
    ) {
        return true;
    }

    // If either operand is another binary expression with +, check recursively
    if (ts.isBinaryExpression(node.left) && node.left.operatorToken.kind === ts.SyntaxKind.PlusToken) {
        return isStringConcatenationChain(node.left);
    }
    if (ts.isBinaryExpression(node.right) && node.right.operatorToken.kind === ts.SyntaxKind.PlusToken) {
        return isStringConcatenationChain(node.right);
    }

    return false;
}

/**
 * The native printer preserves comments, but translation targets must not carry English context annotations.
 * AST literal boundaries keep the scanner from treating regex or template contents as comments.
 */
async function printWithoutComments(api: TsrsApi, node: ts.Expression | ts.SourceFile): Promise<string> {
    // The printer can cook tagged templates without substitutions, changing the raw strings passed to their tags.
    const rawTemplates = getTaggedTemplatesWithoutSubstitutions(node).map((template) => (isRemoteNode(template) ? template.getText() : taggedTemplateRawText.get(template)));
    const printed = await api.printer.printNode(node, {preserveSourceNewlines: false});
    // Without parentheses, the parser reads a bare object initializer as a block.
    const isSourceFile = ts.isSourceFile(node);
    const prefix = isSourceFile ? '' : '(';
    // A trailing line comment must end before the closing parenthesis.
    const suffix = isSourceFile ? '' : '\n)';
    const code = `${prefix}${printed}${suffix}`;
    const lease = await api.createSourceFile('printed.ts', code);
    try {
        const ranges = new Map<number, number>();
        const literalEnds = new Map<number, number>();
        const printedTemplates: ts.NoSubstitutionTemplateLiteral[] = [];
        const collectLiteralBoundaries = (child: ts.Node): void => {
            if (ts.isRegularExpressionLiteral(child) || ts.isNoSubstitutionTemplateLiteral(child) || ts.isTemplateLiteralLikeNode(child)) {
                literalEnds.set(child.getStart(), child.end);
            }
            const template = getTaggedTemplateWithoutSubstitutions(child);
            if (template) {
                printedTemplates.push(template);
            }
            child.forEachChild(collectLiteralBoundaries);
        };
        collectLiteralBoundaries(lease.sourceFile);
        const scanner = ts.createScanner(false, lease.sourceFile.languageVariant, code);
        for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFile; token = scanner.scan()) {
            const start = scanner.getTokenStart();
            const literalEnd = literalEnds.get(start);
            if (literalEnd !== undefined) {
                scanner.resetTokenState(literalEnd);
            } else if (token === ts.SyntaxKind.SingleLineCommentTrivia || token === ts.SyntaxKind.MultiLineCommentTrivia) {
                ranges.set(start, scanner.getTokenEnd());
            }
        }
        // Preserve token separation and line breaks that affect automatic semicolon insertion.
        const replacements = [...ranges].map(([start, end]) => ({start, end, text: code.slice(start, end).replaceAll(/[^\r\n]/g, ' ')}));
        if (printedTemplates.length !== rawTemplates.length) {
            throw new Error('Could not preserve tagged template raw text after printing');
        }
        for (const [index, template] of printedTemplates.entries()) {
            const rawText = rawTemplates.at(index);
            if (rawText !== undefined) {
                replacements.push({start: template.getStart(), end: template.end, text: rawText});
            }
        }
        let result = code;
        // Apply edits from right to left so earlier offsets still refer to the same text.
        for (const {start, end, text} of replacements.sort((left, right) => right.start - left.start)) {
            result = result.slice(0, start) + text + result.slice(end);
        }
        return result.slice(prefix.length, result.length - suffix.length);
    } finally {
        await lease.dispose();
    }
}

export default {
    createPropertyAssignment,
    findAncestor,
    getIndentationOfNode,
    addImport,
    findDefaultExport,
    resolveDeclaration,
    extractIdentifierFromExpression,
    extractKeyFromPropertyNode,
    buildDotNotationPath,
    parseCodeStringToAST,
    createPathAwareVisitor,
    createPathAwareTransformer,
    objectHas,
    injectDeepObjectValue,
    isStringConcatenationChain,
    printWithoutComments,
};
export {TransformerAction, TsrsApi};
export type {ExpressionWithType, SourceFileTransformer, TransformerResult};
