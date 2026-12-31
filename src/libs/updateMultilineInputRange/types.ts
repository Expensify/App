import type {WebComposerRef} from '@components/Composer/types';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import type {ComponentRef} from 'react';
import type {TextInput} from 'react-native';

/**
 * Place the cursor at the end of the value (if there is a value in the input).
 *
 * When a multiline input contains a text value that goes beyond the scroll height, the cursor will be placed
 * at the end of the text value, and automatically scroll the input field to this position after the field gains
 * focus. This provides a better user experience in cases where the text in the field has to be edited. The auto-
 * scroll behaviour works on all platforms except iOS native.
 * See https://github.com/Expensify/App/issues/20836 for more details.
 */
type UpdateMultilineInputRange = (input: HTMLInputElement | BaseTextInputRef | ComponentRef<typeof TextInput> | WebComposerRef | null, shouldAutoFocus?: boolean) => void;

export default UpdateMultilineInputRange;
