/** Focusing a text field while a screen is sliding in can open the mobile keyboard mid-transition. */
const name = 'no-screen-autofocus';

const meta = {
    type: 'problem',
    docs: {
        description: 'Disallow immediate autofocus on text and address fields when a screen opens.',
        recommended: 'error',
    },
    schema: [],
    messages: {
        immediateFocus: 'Use useAutoFocusInput to focus this field after the screen transition finishes.',
    },
};

function isScreenField(element) {
    const component = element.name.name;
    if (component === 'TextInput' || component === 'AddressSearch') {
        return true;
    }
    if (component !== 'InputWrapper') {
        return false;
    }
    const input = element.attributes.find((attribute) => attribute.name?.name === 'InputComponent')?.value?.expression;
    return input?.name === 'TextInput' || input?.name === 'AddressSearch';
}

function create(context) {
    return {
        JSXAttribute(node) {
            if (node.name.name !== 'autoFocus' || node.value?.expression?.value === false || !isScreenField(node.parent)) {
                return;
            }

            // A field revealed by a later choice can legitimately need immediate focus.
            for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
                if (
                    ancestor.type === 'LogicalExpression' ||
                    ancestor.type === 'ConditionalExpression' ||
                    ancestor.type === 'ArrowFunctionExpression' ||
                    ancestor.type === 'FunctionExpression'
                ) {
                    return;
                }
                if (ancestor.type === 'JSXElement' && ancestor.openingElement.name.name === 'ScreenWrapper') {
                    context.report({node, messageId: 'immediateFocus'});
                    return;
                }
            }
        },
    };
}

export {name, meta, create};
