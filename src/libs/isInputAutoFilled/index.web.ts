import isSelectorSupported from '@libs/isSelectorSupported';

import type IsInputAutoFilled from './types';

/**
 * Check the input is auto filled or not
 */
const isInputAutoFilled: IsInputAutoFilled = (input) => {
    if ((!!input && !('matches' in input)) || !input?.matches) {
        return false;
    }
    if (isSelectorSupported(':autofill')) {
        return input.matches(':-webkit-autofill') || input.matches(':autofill');
    }
    return input.matches(':-webkit-autofill');
};

export default isInputAutoFilled;
