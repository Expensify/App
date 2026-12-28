import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

/** BaseTextInputRef can refer to an HTML form as well as a text input. */
function focusTextInputRef(input: BaseTextInputRef | null | undefined) {
    if (!input || !('focus' in input) || typeof input.focus !== 'function') {
        return;
    }
    input.focus();
}

export default focusTextInputRef;
