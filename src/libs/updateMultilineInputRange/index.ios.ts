import type {ComponentRef} from 'react';
import type {TextInput} from 'react-native';

import type UpdateMultilineInputRange from './types';

const updateMultilineInputRange: UpdateMultilineInputRange = (input, shouldAutoFocus = true) => {
    if (!input) {
        return;
    }

    /*
     * Adding this iOS specific patch because of the scroll issue in native iOS
     * Issue: does not scroll multiline input when text exceeds the maximum number of lines
     * For more details: https://github.com/Expensify/App/pull/27702#issuecomment-1728651132
     */
    if (shouldAutoFocus) {
        // The contract's other input types are DOM elements and the web composer, which never reach this file, so on iOS the input is always a TextInput.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        (input as ComponentRef<typeof TextInput>).focus();
    }
};

export default updateMultilineInputRange;
