import {hasOwnKey} from '@libs/ObjectUtils';

import type {IncorporationType} from '@pages/ReimbursementAccount/USD/BusinessInfo/subSteps/TypeBusiness/BusinessTypePicker/types';

import CONST from '@src/CONST';

/**
 * Returns whether a saved or submitted value is a known incorporation type key.
 */
function isIncorporationType(value: string | undefined): value is IncorporationType {
    return typeof value === 'string' && hasOwnKey(CONST.INCORPORATION_TYPES, value);
}

export default isIncorporationType;
