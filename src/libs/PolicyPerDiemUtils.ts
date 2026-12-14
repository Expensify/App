/**
 * Validation and sanitization for workspace per diem destination, subrate, and amount fields.
 * Shared by the RHP edit forms and inline table editing so both surfaces reject the same values.
 * Also builds the per diem row key shared by the rates table and the delete action.
 */
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {Rate} from '@src/types/onyx/Policy';

import {convertToBackendAmount} from './CurrencyUtils';
import StringUtils from './StringUtils';
import {containsHtmlTag} from './ValidationUtils';

/** The reason a proposed per diem destination or subrate name is invalid. */
type PerDiemNameError = typeof CONST.INPUT_VALIDATION_ERRORS.REQUIRED | typeof CONST.INPUT_VALIDATION_ERRORS.INVALID | typeof CONST.INPUT_VALIDATION_ERRORS.TOO_LONG;

/** The reason a proposed per diem amount is invalid. Shared by the RHP edit form and inline table editing. */
type PerDiemAmountError = typeof CONST.INPUT_VALIDATION_ERRORS.REQUIRED;

/**
 * Validates a per diem destination or subrate name against the same rules as the RHP edit forms
 * (required, HTML-like characters, and max length). Returns an error code, or undefined when the name is valid.
 */
function getPerDiemNameError(newName: string): PerDiemNameError | undefined {
    const sanitized = StringUtils.sanitizeName(newName);

    if (StringUtils.isEmptyString(sanitized)) {
        return CONST.INPUT_VALIDATION_ERRORS.REQUIRED;
    }

    // The Name page rejects these in FormProvider. Inline rename only calls this helper, so `</>` would otherwise save from the table.
    if (containsHtmlTag(sanitized)) {
        return CONST.INPUT_VALIDATION_ERRORS.INVALID;
    }

    // Spread to count Unicode code points rather than UTF-16 code units.
    if ([...sanitized].length > CONST.MAX_LENGTH_256) {
        return CONST.INPUT_VALIDATION_ERRORS.TOO_LONG;
    }

    return undefined;
}

/** Translates a {@link PerDiemNameError} into a user-facing message for the given name. */
function getPerDiemNameErrorMessage(translate: LocaleContextProps['translate'], error: PerDiemNameError, name: string): string {
    switch (error) {
        case CONST.INPUT_VALIDATION_ERRORS.REQUIRED:
            return translate('common.error.fieldRequired');
        case CONST.INPUT_VALIDATION_ERRORS.INVALID:
            return translate('common.error.invalidCharacter');
        case CONST.INPUT_VALIDATION_ERRORS.TOO_LONG:
        default:
            return translate('common.error.characterLimitExceedCounter', [...StringUtils.sanitizeName(name)].length, CONST.MAX_LENGTH_256);
    }
}

/**
 * Validates a per diem amount against the same rules as the RHP edit form (required, not zero,
 * and not a lone minus sign). Negatives are allowed. Returns an error code, or undefined when
 * the amount is valid.
 */
function getPerDiemAmountError(amount: string): PerDiemAmountError | undefined {
    const trimmed = amount.trim();
    if (!trimmed || trimmed === '-') {
        return CONST.INPUT_VALIDATION_ERRORS.REQUIRED;
    }

    const numeric = Number(trimmed);
    if (Number.isNaN(numeric) || convertToBackendAmount(numeric) === 0) {
        return CONST.INPUT_VALIDATION_ERRORS.REQUIRED;
    }

    return undefined;
}

/** Translates a {@link PerDiemAmountError} into a user-facing message. */
function getPerDiemAmountErrorMessage(translate: LocaleContextProps['translate'], error: PerDiemAmountError): string {
    switch (error) {
        case CONST.INPUT_VALIDATION_ERRORS.REQUIRED:
        default:
            return translate('common.error.fieldRequired');
    }
}

/**
 * Builds the key that identifies one subrate row. The rates table selects rows by this key and the delete action
 * matches the selection against the custom unit with it, so both must use the same format.
 */
function getPerDiemRowKey(rateID: string, subRateID: string): string {
    return `${rateID}:${subRateID}`;
}

/**
 * Pending deletions remain in Onyx for workspace feedback, but must not be selected or edited.
 * Only the offline workspace table includes them, to show the disabled rows with strikethrough.
 */
function getAvailablePerDiemRate(rate: Rate | undefined, shouldIncludePendingDeletion = false): Rate | undefined {
    if (shouldIncludePendingDeletion) {
        return rate;
    }
    if (!rate || rate.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
        return undefined;
    }
    return {...rate, subRates: rate.subRates?.filter((subrate) => subrate.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)};
}

function hasAvailablePerDiemRates(rates: Record<string, Rate> | undefined): boolean {
    return Object.values(rates ?? {}).some((rate) => !!getAvailablePerDiemRate(rate));
}

export {getPerDiemNameError, getPerDiemNameErrorMessage, getPerDiemAmountError, getPerDiemAmountErrorMessage, getPerDiemRowKey, getAvailablePerDiemRate, hasAvailablePerDiemRates};
