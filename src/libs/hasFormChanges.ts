/** Checks whether any field differs from its initial value. Keys that aren't in the initial values are ignored. */
import CONST from '@src/CONST';
import HOME_ADDRESS_INPUT_IDS from '@src/types/form/HomeAddressForm';
import PERSONAL_BANK_ACCOUNT_INPUT_IDS from '@src/types/form/PersonalBankAccountForm';

import {resolveStateCode} from './CountryUtils';

// The address and personal details forms share the home address field names, while the bank account form uses its own
const STATE_KEYS = new Set<string>([HOME_ADDRESS_INPUT_IDS.STATE, PERSONAL_BANK_ACCOUNT_INPUT_IDS.BANK_INFO_STEP.STATE]);
const ZIP_CODE_KEYS = new Set<string>([HOME_ADDRESS_INPUT_IDS.ZIP_POST_CODE, PERSONAL_BANK_ACCOUNT_INPUT_IDS.BANK_INFO_STEP.ZIP_CODE]);

function normalizeField(value: unknown, key: string, country: unknown): unknown {
    if (typeof value !== 'string') {
        return value;
    }
    const trimmedValue = value.trim();
    if (STATE_KEYS.has(key) && country === CONST.COUNTRY.US) {
        return resolveStateCode(trimmedValue);
    }
    if (ZIP_CODE_KEYS.has(key)) {
        return trimmedValue.toUpperCase();
    }
    return trimmedValue;
}

function hasFormChanges(values: Record<string, unknown> | null | undefined, initialValues: Record<string, unknown>): boolean {
    return Object.keys(initialValues).some((key) => {
        const value = values?.[key];
        if (value === undefined || value === null) {
            return false;
        }
        return normalizeField(value, key, values?.country ?? initialValues.country) !== normalizeField(initialValues[key] ?? '', key, initialValues.country);
    });
}

export default hasFormChanges;
