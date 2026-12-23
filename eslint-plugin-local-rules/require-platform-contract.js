/**
 * Requires every platform-split module (`foo.ts` next to `foo.native.ts`, `index.web.ts` next to `index.ios.ts`, ...) to
 * have a shared contract, and every runtime export of each platform file to be typed with it. Callers import `./foo` and
 * each platform resolves it to a different file, so the contract is what keeps the files in sync.
 * See contributingGuides/STYLE.md#file-organization.
 */
import fs from 'node:fs';
import path from 'node:path';

// Node's ESM loader does not add file extensions, so the helper import needs `.js`, which import/extensions reports
/* eslint-disable import/extensions */
import {getCalleeName} from './utils/onyxReadUtils.js';
/* eslint-enable import/extensions */

const name = 'require-platform-contract';

const meta = {
    type: 'problem',
    docs: {
        description: 'Require a shared types.ts contract in platform-split modules and type each platform file with it.',
        recommended: 'error',
    },
    schema: [],
    messages: {
        missingContract:
            '`{{file}}` has platform variants, so export `{{exportName}}` needs a shared contract: add {{expected}} next to it and type every platform file with it. See contributingGuides/STYLE.md#file-organization.',
        untypedExport:
            'Export `{{exportName}}` is not typed with a type from {{contract}}. Annotate the variable with the shared type, or, for a component, its props parameter. See contributingGuides/STYLE.md#file-organization.',
        reExportedValue:
            "Export `{{exportName}}` is re-exported from '{{source}}', so {{contract}} doesn't type it. If it's the same on every platform, have callers import it from '{{source}}' instead of through this file. Otherwise, type it with {{contract}}. See contributingGuides/STYLE.md#file-organization.",
        satisfiesExport:
            'Export `{{exportName}}` uses `satisfies`, which lets each platform file drift from the others. Drop `satisfies` and annotate the variable with the shared type from {{contract}}. See contributingGuides/STYLE.md#file-organization.',
    },
};

const SOURCE_FILE = /^(?<base>.+?)(?:\.(?<platform>web|native|ios|android))?\.(?:tsx?|jsx?)$/;
const CONTRACT_EXTENSIONS = ['.ts', '.tsx'];
// The type argument of each wrapper that holds the props: `memo<Props>` and `forwardRef<Ref, Props>`.
const WRAPPER_PROPS_TYPE_ARGUMENT = new Map([
    ['memo', 0],
    ['forwardRef', 1],
]);

// How many `const a = b` aliases to follow from an export to its value. It also stops a cycle like `a = b; b = a`.
const MAX_ALIAS_DEPTH = 5;

/** Splits a file name into its module name and platform suffix, or returns undefined for files that can't be a variant. */
function parseFileName(fileName) {
    if (fileName.endsWith('.d.ts')) {
        return undefined;
    }
    const match = SOURCE_FILE.exec(fileName);
    if (!match?.groups) {
        return undefined;
    }
    const {base, platform} = match.groups;
    if (base === 'types' || base.endsWith('.types')) {
        return undefined;
    }
    return {base, platform};
}

/** The contract of a module: `types` for `index`, `<name>.types` for a module named by its file, so each module owns one. */
function getContractNames(base) {
    return base === 'index' ? ['types'] : [`${base}.types`];
}

/** Whether the file belongs to a module that has at least one platform variant, and which contract files exist next to it. */
function getModuleInfo(filename) {
    const directory = path.dirname(filename);
    const parsed = parseFileName(path.basename(filename));
    if (!parsed) {
        return undefined;
    }
    let entries;
    try {
        entries = fs.readdirSync(directory);
    } catch {
        return undefined;
    }
    const variants = entries.map(parseFileName).filter((sibling) => sibling?.base === parsed.base);
    // A lone `foo.web.ts` is a web-only file, not a split: only other web files can import it.
    const isPlatformSplit = variants.length > 1 && variants.some((variant) => variant.platform !== undefined);
    if (!isPlatformSplit) {
        return undefined;
    }
    const contractNames = getContractNames(parsed.base);
    const existingContracts = contractNames.filter((contractName) =>
        CONTRACT_EXTENSIONS.some(
            (extension) => entries.includes(`${contractName}${extension}`) || (entries.includes(contractName) && fs.existsSync(path.join(directory, contractName, `index${extension}`))),
        ),
    );
    const moduleName = parsed.base === 'index' ? path.basename(directory) : parsed.base;
    return {directory, moduleName, contractNames, existingContracts};
}

function formatContractNames(contractNames) {
    return contractNames.map((contractName) => `\`${contractName}.ts\``).join(' or ');
}

/** Whether a member expression reads from `CONST`, like `CONST.Z_INDEX.TOP`. Other objects, like `NativeModules.Foo`, can hold anything. */
function isConstMember(node) {
    if (node.type === 'Identifier') {
        return node.name === 'CONST';
    }
    return node.type === 'MemberExpression' && !node.computed && isConstMember(node.object);
}

/** Whether a value is a constant that needs no contract: literals, `CONST.X`, `as const`, and arrays or objects made of them. */
function isConstant(node) {
    if (!node) {
        return false;
    }
    switch (node.type) {
        case 'Literal':
            return true;
        case 'TemplateLiteral':
            return node.expressions.length === 0;
        case 'UnaryExpression':
            return isConstant(node.argument);
        case 'ArrayExpression':
            return node.elements.every(isConstant);
        case 'ObjectExpression':
            return node.properties.every((property) => property.type === 'Property' && !property.computed && isConstant(property.value));
        case 'TSAsExpression':
            // `as const` narrows a literal; any other cast, like `{} as Api`, claims a shape the value doesn't have.
            return (
                node.typeAnnotation.type === 'TSTypeReference' &&
                node.typeAnnotation.typeName.type === 'Identifier' &&
                node.typeAnnotation.typeName.name === 'const' &&
                isConstant(node.expression)
            );
        case 'MemberExpression':
            return isConstMember(node);
        default:
            return false;
    }
}

/**
 * Whether a type annotation is a contract type itself, like `Props` or `Types.Props`. A type built from one, like
 * `Partial<Props>` or `Props & {extra: string}`, lets a platform file drift, so it doesn't count.
 */
function isContractType(annotation, contractNames) {
    const type = annotation?.type === 'TSTypeAnnotation' ? annotation.typeAnnotation : annotation;
    if (type?.type !== 'TSTypeReference') {
        return false;
    }
    let typeName = type.typeName;
    while (typeName.type === 'TSQualifiedName') {
        typeName = typeName.left;
    }
    return typeName.type === 'Identifier' && contractNames.has(typeName.name);
}

/** Whether an `implements` clause names a contract type, like `implements Api` or `implements Types.Api`. */
function isContractClause(clause, contractNames) {
    let expression = clause.expression;
    while (expression.type === 'MemberExpression') {
        expression = expression.object;
    }
    return expression.type === 'Identifier' && contractNames.has(expression.name);
}

/** Whether a function is named like a component: PascalCase, not SCREAMING_CASE like a constant. */
function isComponentName(functionName) {
    return /^[A-Z]/.test(functionName ?? '') && !/^[A-Z0-9_]+$/.test(functionName);
}

function create(context) {
    const filename = context.filename ?? context.getFilename();
    // Jest mocks sit next to the files they replace, but no platform resolves them, so they aren't variants.
    if (filename.split(path.sep).includes('__mocks__')) {
        return {};
    }
    const moduleInfo = getModuleInfo(filename);
    if (!moduleInfo) {
        return {};
    }
    const contractPaths = new Set(moduleInfo.contractNames.map((contractName) => path.join(moduleInfo.directory, contractName)));
    const contractLabel = formatContractNames(moduleInfo.existingContracts.length > 0 ? moduleInfo.existingContracts : moduleInfo.contractNames);

    /** Whether an import source resolves to one of the module's contract files. */
    function isContractSource(source) {
        if (typeof source !== 'string' || !source.startsWith('.')) {
            return false;
        }
        const resolved = path
            .resolve(moduleInfo.directory, source)
            .replace(/\.tsx?$/, '')
            .replace(/[\\/]index$/, '');
        return contractPaths.has(resolved);
    }

    return {
        Program(program) {
            const contractNames = new Set();
            const declarations = new Map();
            const overloads = [];
            // Types and type-only imports, which `export {A}` can name without exporting a runtime value.
            const typeNames = new Set();
            const runtimeExports = [];

            for (const statement of program.body) {
                if (statement.type === 'ImportDeclaration') {
                    const fromContract = isContractSource(statement.source.value);
                    for (const specifier of statement.specifiers) {
                        if (fromContract) {
                            contractNames.add(specifier.local.name);
                        }
                        if (statement.importKind === 'type' || specifier.importKind === 'type') {
                            typeNames.add(specifier.local.name);
                        }
                        declarations.set(specifier.local.name, {type: 'Import', fromContract, source: statement.source.value});
                    }
                    continue;
                }
                const declaration = statement.type === 'ExportNamedDeclaration' || statement.type === 'ExportDefaultDeclaration' ? statement.declaration : statement;
                if (declaration?.type === 'VariableDeclaration') {
                    for (const declarator of declaration.declarations) {
                        if (declarator.id.type === 'Identifier') {
                            declarations.set(declarator.id.name, declarator);
                        }
                    }
                } else if ((declaration?.type === 'FunctionDeclaration' || declaration?.type === 'ClassDeclaration' || declaration?.type === 'TSEnumDeclaration') && declaration.id) {
                    declarations.set(declaration.id.name, declaration);
                } else if (declaration?.type === 'TSDeclareFunction') {
                    overloads.push(declaration);
                } else if ((declaration?.type === 'TSInterfaceDeclaration' || declaration?.type === 'TSTypeAliasDeclaration') && declaration.id) {
                    typeNames.add(declaration.id.name);
                }
            }

            for (const statement of program.body) {
                if (statement.type === 'ExportDefaultDeclaration') {
                    // An overload signature or an interface has no runtime value; an overload's implementation is checked instead.
                    if (statement.declaration.type !== 'TSDeclareFunction' && statement.declaration.type !== 'TSInterfaceDeclaration') {
                        runtimeExports.push({exportName: 'default', valueName: moduleInfo.moduleName, node: statement.declaration, reportNode: statement});
                    }
                } else if (statement.type === 'ExportNamedDeclaration' && statement.exportKind !== 'type') {
                    const declaration = statement.declaration;
                    if (declaration?.type === 'VariableDeclaration') {
                        for (const declarator of declaration.declarations) {
                            runtimeExports.push({exportName: declarator.id.name ?? '{...}', valueName: declarator.id.name, node: declarator, reportNode: declarator});
                        }
                    } else if ((declaration?.type === 'FunctionDeclaration' || declaration?.type === 'ClassDeclaration' || declaration?.type === 'TSEnumDeclaration') && declaration.id) {
                        runtimeExports.push({exportName: declaration.id.name, valueName: declaration.id.name, node: declaration, reportNode: declaration});
                    } else if (!declaration) {
                        for (const specifier of statement.specifiers) {
                            if (specifier.exportKind === 'type' || (!statement.source && typeNames.has(specifier.local.name))) {
                                continue;
                            }
                            const exportName = specifier.exported.name ?? specifier.exported.value;
                            // `export {x} from 'y'` is the same as importing and exporting `x`: typed only when `y` is the contract.
                            const node = statement.source
                                ? {type: 'ReExport', fromContract: isContractSource(statement.source.value), source: statement.source.value}
                                : {type: 'Identifier', name: specifier.local.name};
                            runtimeExports.push({exportName, valueName: exportName, node, reportNode: specifier});
                        }
                    }
                } else if (statement.type === 'ExportAllDeclaration' && statement.exportKind !== 'type') {
                    runtimeExports.push({
                        exportName: '*',
                        node: {type: 'ReExport', fromContract: isContractSource(statement.source.value), source: statement.source.value},
                        reportNode: statement,
                    });
                }
            }

            // A component is typed by its props parameter. Any other function is typed by annotating its variable with a
            // function type from the contract, which covers every parameter and the return type.
            const hasContractProps = (fn) => {
                const props = fn.params.at(0);
                return isContractType(props?.typeAnnotation ?? props?.left?.typeAnnotation, contractNames);
            };

            /**
             * Classifies an exported value as `typed`, `constant`, `satisfies`, `reExport` or `untyped`. `valueName` is the name the value is
             * known by, which tells components from other functions; `isComponent` is set inside `memo` and `forwardRef`.
             */
            const classify = (node, valueName, isComponent = false, depth = 0) => {
                if (!node || depth > MAX_ALIAS_DEPTH) {
                    return 'untyped';
                }
                switch (node.type) {
                    case 'Identifier': {
                        const declaration = declarations.get(node.name);
                        if (!declaration) {
                            return 'untyped';
                        }
                        if (declaration.type === 'Import') {
                            // A value the contract itself exports is the shared implementation.
                            return declaration.fromContract ? 'typed' : 'reExport';
                        }
                        return classify(declaration, node.name, isComponent, depth + 1);
                    }
                    case 'VariableDeclarator':
                        if (node.init?.type === 'TSSatisfiesExpression') {
                            return 'satisfies';
                        }
                        if (isContractType(node.id.typeAnnotation, contractNames)) {
                            return 'typed';
                        }
                        return classify(node.init, node.id.name ?? valueName, isComponent, depth + 1);
                    case 'FunctionDeclaration': {
                        const functionName = node.id?.name ?? valueName;
                        if (!isComponent && !isComponentName(functionName)) {
                            return 'untyped';
                        }
                        const ownOverloads = overloads.filter((overload) => overload.id?.name === node.id?.name);
                        if (ownOverloads.length === 0) {
                            return hasContractProps(node) ? 'typed' : 'untyped';
                        }
                        // Overload signatures type no-op implementations. Callers see only the signatures, so each one has to
                        // take the contract's props, and the hidden implementation either ignores its props or takes them too.
                        const implementationTyped = node.params.length === 0 || hasContractProps(node);
                        return ownOverloads.every(hasContractProps) && implementationTyped ? 'typed' : 'untyped';
                    }
                    case 'FunctionExpression':
                    case 'ArrowFunctionExpression':
                        return (isComponent || isComponentName(node.id?.name ?? valueName)) && hasContractProps(node) ? 'typed' : 'untyped';
                    case 'ClassDeclaration':
                    case 'ClassExpression': {
                        const implementsContract = (node.implements ?? []).some((clause) => isContractClause(clause, contractNames));
                        const superProps = (node.superTypeArguments ?? node.superTypeParameters)?.params.at(0);
                        return implementsContract || isContractType(superProps, contractNames) ? 'typed' : 'untyped';
                    }
                    case 'CallExpression':
                        if (WRAPPER_PROPS_TYPE_ARGUMENT.has(getCalleeName(node.callee)) && node.arguments.length > 0) {
                            const propsTypeArgument = (node.typeArguments ?? node.typeParameters)?.params.at(WRAPPER_PROPS_TYPE_ARGUMENT.get(getCalleeName(node.callee)));
                            if (isContractType(propsTypeArgument, contractNames)) {
                                return 'typed';
                            }
                            return classify(node.arguments.at(0), valueName, true, depth + 1);
                        }
                        return 'untyped';
                    case 'TSSatisfiesExpression':
                        return 'satisfies';
                    case 'ReExport':
                        return node.fromContract ? 'typed' : 'reExport';
                    case 'TSEnumDeclaration':
                        return 'constant';
                    default:
                        return isConstant(node) ? 'constant' : 'untyped';
                }
            };

            /** The module a re-exported value comes from, following `const a = b` aliases back to its import. */
            const getReExportSource = (node, depth = 0) => {
                if (!node || depth > MAX_ALIAS_DEPTH) {
                    return undefined;
                }
                if (node.type === 'ReExport') {
                    return node.source;
                }
                if (node.type === 'VariableDeclarator') {
                    return getReExportSource(node.init, depth + 1);
                }
                if (node.type !== 'Identifier') {
                    return undefined;
                }
                const declaration = declarations.get(node.name);
                return declaration?.type === 'Import' ? declaration.source : getReExportSource(declaration, depth + 1);
            };

            const results = runtimeExports.map((runtimeExport) => ({...runtimeExport, kind: classify(runtimeExport.node, runtimeExport.valueName)}));
            if (moduleInfo.existingContracts.length === 0) {
                if (results.every((result) => result.kind === 'constant')) {
                    // No exports (a side-effect module) or only constants: nothing to keep in sync.
                    return;
                }
                // One report per export, so the seatbelt count grows when a grandfathered module gains another export.
                for (const result of results) {
                    context.report({
                        node: result.reportNode,
                        messageId: 'missingContract',
                        data: {file: path.basename(filename), exportName: result.exportName, expected: formatContractNames(moduleInfo.contractNames)},
                    });
                }
                return;
            }

            for (const result of results) {
                // Once a module has a contract, a constant has to follow it too: another platform file may export a function.
                const reExportSource = result.kind === 'reExport' ? getReExportSource(result.node) : undefined;
                if (reExportSource) {
                    context.report({node: result.reportNode, messageId: 'reExportedValue', data: {exportName: result.exportName, source: reExportSource, contract: contractLabel}});
                } else if (result.kind === 'untyped' || result.kind === 'constant' || result.kind === 'reExport') {
                    context.report({node: result.reportNode, messageId: 'untypedExport', data: {exportName: result.exportName, contract: contractLabel}});
                } else if (result.kind === 'satisfies') {
                    context.report({node: result.reportNode, messageId: 'satisfiesExport', data: {exportName: result.exportName, contract: contractLabel}});
                }
            }
        },
    };
}

export {name, meta, create};
