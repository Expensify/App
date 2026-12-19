import {hasOwnKey} from '@libs/ObjectUtils';

import CONST from '@src/CONST';

type IncorporationType = keyof typeof CONST.INCORPORATION_TYPES;

/**
 * Returns whether a saved or submitted value is a known incorporation type key.
 */
function isIncorporationType(value: string | undefined): value is IncorporationType {
    return typeof value === 'string' && hasOwnKey(CONST.INCORPORATION_TYPES, value);
}

export default isIncorporationType;
