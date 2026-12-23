import * as fs from 'fs';
import {globSync} from 'glob';
import * as path from 'path';
import * as ts from 'tsrs/ast';

import TSCompilerUtils, {TsrsApi} from './utils/TSCompilerUtils';

type StyleDefinition = {
    key: string;
    file: string;
    line: number;
    column: number;
};

// Static patterns and constants - created once
const STYLE_FILE_EXTENSIONS = '**/*.{ts,tsx}';
const STYLE_KEY_SKIP_PATTERNS = new Set(['default', 'exports', 'module', 'require', 'import', 'from', 'theme', 'colors', 'variables', 'CONST', 'Platform', 'StyleSheet']);
// Keys that are kept even without a consumer. Applies to keys from every scanned style file, not only src/styles/index.ts. textVariants mirrors the Figma Product type scale 1:1 (see tests/unit/TextVariantTest.tsx).
const UNUSED_STYLE_KEY_ALLOWLIST = new Set(['finePrintStrong']);
// The avatar styles are read dynamically via `styles[singleAvatarStyleKey]` / `styles[secondAvatarStyleKey]`, so a usage search by name cannot see them.
// The key is chosen in these two files (as union type members and returned fields), so a string literal equal to the key in them counts as a usage.
// If a key leaves these files, the script reports it as unused.
const DYNAMIC_STYLE_KEY_FILES = new Set(['src/components/Avatar/layouts/getDiagonalAvatarSizing.ts', 'src/components/Avatar/layouts/getSubscriptAvatarSizing.ts']);
// Use EXCLUDED_STYLE_DIRS to clarify which directories are being ignored
const EXCLUDED_STYLE_DIRS = ['src/styles/utils/**', 'src/styles/generators/**', 'src/styles/theme/**'];

// Unwraps an arrow function body down to the style object: `({...})`, `{...}`, `{...} satisfies T`, `{...} as T`, `<T>{...}`, `{...}!`, a call whose first argument is the style object (`StyleSheet.create({...})`)
// or a block body that returns one of these (the last top-level `return` counts).
// It loops because these shapes can be combined in any order. Anything else returns undefined.
function getStyleObject(body: ts.ConciseBody): ts.ObjectLiteralExpression | undefined {
    let current: ts.Node | undefined = body;
    while (current) {
        if (ts.isBlock(current)) {
            current = current.statements.findLast(ts.isReturnStatement)?.expression;
        } else if (
            ts.isParenthesizedExpression(current) ||
            ts.isSatisfiesExpression(current) ||
            ts.isAsExpression(current) ||
            ts.isTypeAssertion(current) ||
            ts.isNonNullExpression(current)
        ) {
            current = current.expression;
        } else if (ts.isCallExpression(current)) {
            current = current.arguments.at(0);
        } else {
            return ts.isObjectLiteralExpression(current) ? current : undefined;
        }
    }
    return undefined;
}

class ComprehensiveStylesFinder {
    private rootDir: string;

    private styleDefinitions = new Map<string, StyleDefinition>();

    private fileContents = new Map<string, string>();

    private indexDefinitionCounts = new Map<string, number>();

    private indexRootName: string | undefined;

    private indexSpreadFunctionNames: string[] = [];

    constructor(rootDir: string) {
        this.rootDir = rootDir;
    }

    /**
     * Checks that src/styles/index.ts was read as expected. Returns an error message when the root style function (the `export default` of the file) is not found,
     * when a function it spreads has no matching declaration or yields no definitions, or when a root that spreads nothing yields none itself,
     * so the check cannot pass blind after a refactor of that file. Returns undefined when the structure is fine.
     */
    public getIndexStructureProblem(): string | undefined {
        const structureMismatch = 'The script no longer matches the structure of that file.';
        if (!this.indexRootName) {
            return `❌ Found no \`export default\` style function in src/styles/index.ts. ${structureMismatch}`;
        }

        // The root usually only spreads the other style functions, so it may yield nothing itself. Without any spread it must hold the definitions.
        if (this.indexSpreadFunctionNames.length === 0 && !this.indexDefinitionCounts.get(this.indexRootName)) {
            return `❌ Read 0 style definitions from ${this.indexRootName} in src/styles/index.ts. ${structureMismatch}`;
        }

        for (const functionName of this.indexSpreadFunctionNames) {
            if (!this.indexDefinitionCounts.get(functionName)) {
                return `❌ Read 0 style definitions from ${functionName} in src/styles/index.ts. ${structureMismatch}`;
            }
        }

        return undefined;
    }

    public async findUnusedStyles(): Promise<StyleDefinition[]> {
        await using api = new TsrsApi();
        console.log('🔍 Step 1: Finding all style definitions...');
        await this.findAllStyleDefinitions(api);
        console.log(`📊 Found ${this.styleDefinitions.size} style definitions`);

        console.log('🔍 Step 2: Loading all file contents...');
        this.loadAllFileContents();

        console.log('🔍 Step 3: Comprehensive style usage analysis...');
        await this.findStyleUsagesComprehensive(api);

        console.log('📊 Step 4: Identifying unused styles...');
        return this.getUnusedStyles();
    }

    private async findAllStyleDefinitions(api: TsrsApi): Promise<void> {
        const styleFiles = globSync(`src/styles/${STYLE_FILE_EXTENSIONS}`, {
            cwd: this.rootDir,
            ignore: EXCLUDED_STYLE_DIRS,
        });

        console.log(`Scanning ${styleFiles.length} main style files (excluding utils/generators/themes)...`);

        let indexContent: string | undefined;
        for (const file of styleFiles) {
            const fullPath = path.join(this.rootDir, file);
            try {
                const fileContent = fs.readFileSync(fullPath, 'utf8');
                await using parsed = await api.createSourceFile(fullPath, fileContent);
                if (file === 'src/styles/index.ts') {
                    indexContent = fileContent;
                }
                this.extractStyleKeysFromFile(parsed.sourceFile, file);
            } catch (error) {
                console.warn(`Warning: Could not read style file ${file}:`, error);
            }
        }

        // Spread crediting must run after every style file has registered its definitions, or glob order decides which spreads count.
        if (indexContent) {
            await this.checkSpreadPatternsInStylesFile(api, indexContent, 'src/styles/index.ts');
        }
    }

    private extractStyleKeysFromFile(sourceFile: ts.SourceFile, file: string): void {
        if (file === 'src/styles/index.ts') {
            this.extractIndexStyleDefinitions(sourceFile, file);
            return;
        }

        const visit = (node: ts.Node) => {
            // For other files, process all style-like nodes normally
            this.extractStyleDefinitionFromNode(node, sourceFile, file);
            node.forEachChild(visit);
        };

        visit(sourceFile);
    }

    /**
     * Reads the definitions of src/styles/index.ts without knowing any function names. The root is the identifier in `export default <root>`,
     * and the functions that hold the definitions are the root itself plus every function it spreads (`...staticStyles(theme)`).
     * Top-level constants and other functions are skipped.
     */
    private extractIndexStyleDefinitions(sourceFile: ts.SourceFile, file: string): void {
        const arrowFunctions = new Map<string, ts.ArrowFunction>();
        let rootName: string | undefined;

        const collect = (node: ts.Node) => {
            if (ts.isExportAssignment(node) && !node.isExportEquals && ts.isIdentifier(node.expression)) {
                rootName = node.expression.text;
            }
            if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && ts.isArrowFunction(node.initializer)) {
                arrowFunctions.set(node.name.text, node.initializer);
            }
            // Don't continue traversing for variable declarations and functions
            if (ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node)) {
                return;
            }
            node.forEachChild(collect);
        };
        collect(sourceFile);

        this.indexRootName = rootName;
        const rootFunction = rootName ? arrowFunctions.get(rootName) : undefined;
        if (!rootName || !rootFunction) {
            return;
        }

        const rootObject = getStyleObject(rootFunction.body);
        if (rootObject) {
            for (const property of rootObject.properties) {
                if (ts.isSpreadAssignment(property) && ts.isCallExpression(property.expression) && ts.isIdentifier(property.expression.expression)) {
                    this.indexSpreadFunctionNames.push(property.expression.expression.text);
                }
            }
        }

        for (const functionName of new Set([rootName, ...this.indexSpreadFunctionNames])) {
            const styleFunction = arrowFunctions.get(functionName);
            const styleObject = styleFunction ? getStyleObject(styleFunction.body) : undefined;
            if (styleObject) {
                // Process each property in the returned object
                this.indexDefinitionCounts.set(functionName, this.extractStyleDefinitionsFromObject(styleObject, sourceFile, file));
            }
        }
    }

    /**
     * Extracts style definitions from a TypeScript object literal expression.
     *
     * This function scans through all properties in an object literal (typically the main styles object)
     * and records every named entry as a style definition, whatever its value is:
     * - Property assignments (e.g., `myStyle: { color: 'red' }`, `myStyle: (isSmall) => ({...})`, `myStyle: helper(theme)`)
     * - Shorthand properties, methods and accessors
     *
     * Entries are added to the styleDefinitions map with their source location for later unused style detection,
     * unless the key is a spread, a computed/numeric/template key, listed in STYLE_KEY_SKIP_PATTERNS or in UNUSED_STYLE_KEY_ALLOWLIST.
     *
     * @param objectLiteral - The TypeScript object literal expression to scan for style definitions
     * @param sourceFile - The TypeScript source file containing the object literal
     * @param file - The relative file path for tracking style definition locations
     * @returns The number of style definitions captured from the object
     */
    private extractStyleDefinitionsFromObject(objectLiteral: ts.ObjectLiteralExpression, sourceFile: ts.SourceFile, file: string): number {
        let capturedCount = 0;
        for (const property of objectLiteral.properties) {
            // Only named entries are definitions: spreads and computed, numeric or template keys are skipped.
            if (ts.isSpreadAssignment(property) || !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))) {
                continue;
            }

            const key = property.name.text;
            if (this.isStyleKey(key)) {
                try {
                    const {line, character} = sourceFile.getLineAndCharacterOfPosition(property.getStart());
                    this.styleDefinitions.set(key, {
                        key,
                        file,
                        line: line + 1,
                        column: character + 1,
                    });
                    capturedCount++;
                } catch (error) {
                    console.warn(`Warning: Could not get position for style '${key}' in ${file}`);
                }
            }
        }

        return capturedCount;
    }

    /**
     * Extracts a style definition from an individual TypeScript AST node.
     *
     * This function processes individual AST nodes (typically during tree traversal) to identify
     * style definitions in non-main style files. It handles three types of style definitions:
     * - Property assignments with object literal values (e.g., `myStyle: { color: 'red' }`)
     * - Method declarations that return styles (e.g., `myStyle: () => ({ color: 'red' })`)
     * - Variable declarations that define styles (e.g., `const myStyle = { color: 'red' }`)
     *
     * @param node - The TypeScript AST node to check for style definitions
     * @param sourceFile - The TypeScript source file containing the node
     * @param file - The relative file path for tracking style definition locations
     */
    private extractStyleDefinitionFromNode(node: ts.Node, sourceFile: ts.SourceFile, file: string): void {
        // Look for object literal properties (style definitions)
        if (ts.isPropertyAssignment(node) || ts.isMethodDeclaration(node)) {
            const key = TSCompilerUtils.extractKeyFromPropertyNode(node);

            if (key && this.isStyleKey(key)) {
                try {
                    let shouldCapture = false;
                    if (ts.isPropertyAssignment(node)) {
                        // For PropertyAssignment, check if the value is an object literal
                        if (ts.isObjectLiteralExpression(node.initializer)) {
                            shouldCapture = true;
                        }
                    } else if (ts.isMethodDeclaration(node)) {
                        // For MethodDeclaration, it's a function that returns styles
                        shouldCapture = true;
                    }

                    if (shouldCapture) {
                        const {line, character} = sourceFile.getLineAndCharacterOfPosition(node.getStart());
                        this.styleDefinitions.set(key, {
                            key,
                            file,
                            line: line + 1,
                            column: character + 1,
                        });
                    }
                } catch (error) {
                    console.warn(`Warning: Could not get position for style '${key}' in ${file}`);
                }
            }
        }

        // Also look for variable declarations that might be styles
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
            const key = node.name.text;
            if (this.isStyleKey(key)) {
                try {
                    const {line, character} = sourceFile.getLineAndCharacterOfPosition(node.getStart());
                    this.styleDefinitions.set(key, {
                        key,
                        file,
                        line: line + 1,
                        column: character + 1,
                    });
                } catch (error) {
                    console.warn(`Warning: Could not get position for style '${key}' in ${file}`);
                }
            }
        }
    }

    private isStyleKey(key: string): boolean {
        // Skip patterns that are likely not style keys, and the allowlisted keys, which are real styles that are kept on purpose
        if (STYLE_KEY_SKIP_PATTERNS.has(key) || UNUSED_STYLE_KEY_ALLOWLIST.has(key)) {
            return false;
        }

        return true;
    }

    private loadAllFileContents(): void {
        // Use excludeMainStyleFiles to exclude only the main style definition files
        // Keep utils/generators/themes for usage checking
        // src/styles/index.ts is not scanned for usages, so a key referenced only inside index.ts (outside a spread) is reported as unused
        const excludeMainStyleFiles = ['src/styles/index.ts', 'src/styles/variables.ts'];

        const sourceFiles = globSync(`src/**/${STYLE_FILE_EXTENSIONS}`, {
            cwd: this.rootDir,
            ignore: excludeMainStyleFiles,
        });

        console.log(`Loading ${sourceFiles.length} source files (including utils/generators/themes for usage checking)...`);

        for (const file of sourceFiles) {
            const fullPath = path.join(this.rootDir, file);
            try {
                // Check if it's actually a file (not a directory)
                const stat = fs.lstatSync(fullPath);
                if (!stat.isFile()) {
                    console.warn(`Skipping ${file}: not a file`);
                    continue;
                }

                const fileContent = fs.readFileSync(fullPath, 'utf8');
                this.fileContents.set(file, fileContent);
            } catch (error) {
                console.warn(`Warning: Could not read source file ${file}:`, error);
            }
        }
    }

    private async findStyleUsagesComprehensive(api: TsrsApi): Promise<void> {
        const allFiles = Array.from(this.fileContents.entries());
        console.log(`Analyzing usage patterns for ${this.styleDefinitions.size} style keys across ${allFiles.length} files...`);

        let processedFiles = 0;
        for (const [file, content] of allFiles) {
            await this.analyzeFileForStyleUsage(api, file, content);
            processedFiles++;

            // Early termination: if all styles are found, stop processing
            if (this.styleDefinitions.size === 0) {
                console.log(`  ✅ All styles found as used!`);
                break;
            }

            // Show progress every 100 files
            if (processedFiles % 100 === 0) {
                console.log(`  ${this.styleDefinitions.size} styles remaining...`);
            }
        }

        console.log(`  Completed analysis.`);
    }

    private async analyzeFileForStyleUsage(api: TsrsApi, file: string, content: string): Promise<void> {
        const keysToCheck = Array.from(this.styleDefinitions.keys()).filter((key) => content.includes(key));
        if (keysToCheck.length === 0) {
            return;
        }

        try {
            await using parsed = await api.createSourceFile(path.join(this.rootDir, file), content);
            this.removeUsedStyleKeys(parsed.sourceFile, keysToCheck, file);
        } catch (error) {
            console.warn(`Warning: Could not parse ${file} for usage detection, falling back to text search:`, error);
            for (const key of keysToCheck) {
                this.styleDefinitions.delete(key);
            }
        }
    }

    private async checkSpreadPatternsInStylesFile(api: TsrsApi, content: string, file: string): Promise<void> {
        try {
            await using parsed = await api.createSourceFile(path.join(this.rootDir, file), content);

            const visit = (node: ts.Node) => {
                // Handle object spread assignments (in object literals)
                if (ts.isSpreadAssignment(node)) {
                    this.handleSpreadExpression(node.expression);
                }

                // Handle array/function spread elements
                else if (ts.isSpreadElement(node)) {
                    this.handleSpreadExpression(node.expression);
                }

                node.forEachChild(visit);
            };

            visit(parsed.sourceFile);
        } catch (error) {
            console.warn(`Warning: Could not parse ${file} for spread detection:`, error);
        }
    }

    private handleSpreadExpression(expression: ts.Expression): void {
        // Simple spreads like ...baseStyle
        if (ts.isIdentifier(expression)) {
            const objectName = expression.text;
            if (this.styleDefinitions.has(objectName)) {
                this.styleDefinitions.delete(objectName);
            }
        }

        // Property access spreads like ...positioning.pFixed
        else if (ts.isPropertyAccessExpression(expression)) {
            if (ts.isIdentifier(expression.expression) && ts.isIdentifier(expression.name)) {
                const objectName = expression.expression.text;
                const propertyName = expression.name.text;

                // Mark BOTH the object name and property name as used
                if (this.styleDefinitions.has(objectName)) {
                    this.styleDefinitions.delete(objectName);
                }
                if (this.styleDefinitions.has(propertyName)) {
                    this.styleDefinitions.delete(propertyName);
                }
            }
            // For complex property access (e.g., ...theme.styles.button)
            else {
                this.extractIdentifiersFromExpression(expression);
            }
        }

        // Element access spreads like ...styles['key']
        else if (ts.isElementAccessExpression(expression)) {
            if (ts.isIdentifier(expression.expression)) {
                const objectName = expression.expression.text;
                if (this.styleDefinitions.has(objectName)) {
                    this.styleDefinitions.delete(objectName);
                }
            }
            // Also check if the key is a string literal
            if (ts.isStringLiteral(expression.argumentExpression)) {
                const key = expression.argumentExpression.text;
                if (this.styleDefinitions.has(key)) {
                    this.styleDefinitions.delete(key);
                }
            }
        }

        // For all other complex expressions, extract any identifiers
        else {
            this.extractIdentifiersFromExpression(expression);
        }
    }

    private extractIdentifiersFromExpression(expression: ts.Expression): void {
        const visit = (node: ts.Node) => {
            if (ts.isIdentifier(node)) {
                const name = node.text;
                if (this.styleDefinitions.has(name)) {
                    this.styleDefinitions.delete(name);
                }
            }
            node.forEachChild(visit);
        };

        visit(expression);
    }

    private removeUsedStyleKeys(sourceFile: ts.SourceFile, keysToCheck: string[], file: string): void {
        const remainingKeys = new Set(keysToCheck);
        const countStringLiterals = DYNAMIC_STYLE_KEY_FILES.has(file);
        const visit = (node: ts.Node): void => {
            if (remainingKeys.size === 0) {
                return;
            }

            const parent = node.parent;
            if (ts.isIdentifier(node)) {
                const isPropertyName =
                    parent &&
                    (ts.isPropertyAssignment(parent) || ts.isMethodDeclaration(parent) || ts.isGetAccessorDeclaration(parent) || ts.isSetAccessorDeclaration(parent)) &&
                    parent.name === node;
                if (!isPropertyName && remainingKeys.delete(node.text)) {
                    this.styleDefinitions.delete(node.text);
                }
            } else if (ts.isStringLiteral(node) && (countStringLiterals || (parent && ts.isElementAccessExpression(parent) && parent.argumentExpression === node))) {
                if (remainingKeys.delete(node.text)) {
                    this.styleDefinitions.delete(node.text);
                }
            }

            node.forEachChild(visit);
        };
        visit(sourceFile);
    }

    private getUnusedStyles(): StyleDefinition[] {
        // Whatever remains in styleDefinitions are the unused styles
        const unused = Array.from(this.styleDefinitions.values());
        return unused.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
    }
}

// CLI interface
async function main() {
    const rootDir = process.cwd();

    try {
        const finder = new ComprehensiveStylesFinder(rootDir);
        const unusedStyles = await finder.findUnusedStyles();

        const indexStructureProblem = finder.getIndexStructureProblem();
        if (indexStructureProblem) {
            console.error(indexStructureProblem);
            process.exit(1);
        }

        if (unusedStyles.length === 0) {
            console.log('✅ No unused styles found!');
            process.exit(0);
        }

        console.error(`Found ${unusedStyles.length} unused styles:`);
        console.log('');

        const groupedByFile: Record<string, StyleDefinition[]> = {};
        for (const style of unusedStyles) {
            if (!groupedByFile[style.file]) {
                groupedByFile[style.file] = [];
            }
            groupedByFile[style.file].push(style);
        }

        for (const [file, styles] of Object.entries(groupedByFile)) {
            console.log(`📁 ${file}:`);
            for (const style of styles) {
                console.log(`  - ${style.key} (line ${style.line}:${style.column})`);
            }
            console.log('');
        }

        process.exit(1);
    } catch (error) {
        console.error('❌ Error analyzing styles:', error);
        process.exit(1);
    }
}

if (require.main === module) {
    main();
}

export {ComprehensiveStylesFinder};
export type {StyleDefinition};
