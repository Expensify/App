import CONST from '@src/CONST';
import type {Country} from '@src/CONST';

function isCountryCode(code: string): code is Country {
    return Object.hasOwn(CONST.ALL_COUNTRIES, code);
}

export default isCountryCode;
