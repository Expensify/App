const name = 'no-modal-boolean-props';

const meta = {
    type: 'problem',
    docs: {
        description: 'Disallow boolean props on modals. Each one doubles the variants a modal has to support, and composition covers the same needs.',
        recommended: 'error',
    },
    schema: [],
    messages: {
        modalBooleanProp:
            'Do not add the boolean prop `{{prop}}` to a modal. If it changes what the modal shows, let the caller pass that content as children. If it changes how the modal behaves, make a variant with its own name. If it is the state of one part, like a loading button, set it on that part. See .claude/skills/app-coding-standards/rules/clean-react-1-composition-over-config.md',
    },
};

// The caller opens and closes a modal with this prop.
const ALLOWED_PROPS = new Set(['isVisible']);

// `A & {...}` and `A | {...}` still describe the props themselves.
const PROPS_TYPE_PARTS = new Set(['TSTypeLiteral', 'TSIntersectionType', 'TSUnionType']);

function isBooleanLiteral(type) {
    return type.type === 'TSLiteralType' && typeof type.literal.value === 'boolean';
}

function isBooleanType(type) {
    if (type.type === 'TSUnionType') {
        const values = type.types.filter((member) => member.type !== 'TSUndefinedKeyword' && member.type !== 'TSNullKeyword');
        // `Color | false` is a value that can be turned off, so a boolean literal counts only when nothing else is in the union.
        return values.some((member) => member.type === 'TSBooleanKeyword') || (values.length > 0 && values.every(isBooleanLiteral));
    }
    return type.type === 'TSBooleanKeyword' || isBooleanLiteral(type);
}

/** Whether the node is `PropsWithChildren<...>`, or the type arguments inside it. */
function isPropsWithChildren(node) {
    const typeReference = node.type === 'TSTypeParameterInstantiation' ? node.parent : node;
    // `React.PropsWithChildren` has the name on its right side.
    const typeName = typeReference.typeName?.right ?? typeReference.typeName;
    return typeName?.name === 'PropsWithChildren';
}

/** Whether the property is declared directly in a `*Props` type, and not in an object or a function inside one. */
function isProp(property) {
    let node = property.parent;
    while (PROPS_TYPE_PARTS.has(node.type) || isPropsWithChildren(node)) {
        node = node.parent;
    }
    return node.type === 'TSTypeAliasDeclaration' && node.id.name.endsWith('Props');
}

function create(context) {
    return {
        TSPropertySignature(node) {
            const prop = node.key.name ?? node.key.value;
            if (ALLOWED_PROPS.has(prop) || !node.typeAnnotation || !isBooleanType(node.typeAnnotation.typeAnnotation) || !isProp(node)) {
                return;
            }
            context.report({node, messageId: 'modalBooleanProp', data: {prop}});
        },
    };
}

export {name, meta, create};
