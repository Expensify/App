import {hasOwnKey} from '@libs/ObjectUtils';

import CONST from '@src/CONST';
import type {Country} from '@src/CONST';

function isCountryCode(code: string): code is Country {
    return hasOwnKey(CONST.ALL_COUNTRIES, code);
}

export default isCountryCode;
