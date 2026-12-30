import type UpdateMultilineInputRange from './types';

const updateMultilineInputRange: UpdateMultilineInputRange = (input, shouldAutoFocus = true) => {
    // BaseTextInputRef also allows HTMLFormElement (which has `elements`); exclude it here so the check below narrows both input and textarea elements without a cast.
    if (!input || 'elements' in input) {
        return;
    }

    if ('value' in input && typeof input.value === 'string' && 'setSelectionRange' in input && typeof input.setSelectionRange === 'function') {
        const length = input.value.length;
        if (shouldAutoFocus) {
            input.setSelectionRange(length, length);
        }
        // eslint-disable-next-line no-param-reassign
        input.scrollTop = input.scrollHeight;
    }
};

export default updateMultilineInputRange;
