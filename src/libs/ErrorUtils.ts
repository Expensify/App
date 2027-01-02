import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {TranslationPaths} from '@src/languages/types';
import type {ErrorFields, Errors, TranslationKeyError, TranslationKeyErrors} from '@src/types/onyx/OnyxCommon';
import type Response from '@src/types/onyx/Response';
import type {ReceiptError} from '@src/types/onyx/Transaction';
import {isEmptyValueObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry, OnyxKey} from 'react-native-onyx';

import mapValues from 'lodash/mapValues';

import DateUtils from './DateUtils';
import {translate} from './Localize';
import {isRecord} from './ObjectUtils';

function getAuthenticateErrorMessage<TKey extends OnyxKey>(response: Response<TKey>): TranslationPaths {
    switch (response.jsonCode) {
        case CONST.JSON_CODE.UNABLE_TO_RETRY:
            return 'session.offlineMessageRetry';
        case 401:
            return 'passwordForm.error.incorrectLoginOrPassword';
        case 402:
            // If too few characters are passed as the password, the WAF will pass it to the API as an empty
            // string, which results in a 402 error from Auth.
            if (response.message === '402 Missing partnerUserSecret') {
                return 'passwordForm.error.incorrectLoginOrPassword';
            }
            return 'passwordForm.error.twoFactorAuthenticationEnabled';
        case 403:
            if (response.message === 'Invalid code') {
                return 'passwordForm.error.incorrect2fa';
            }
            return 'passwordForm.error.invalidLoginOrPassword';
        case 404:
            return 'passwordForm.error.unableToResetPassword';
        case 405:
            return 'passwordForm.error.noAccess';
        case 413:
            return 'passwordForm.error.accountLocked';
        default:
            return 'passwordForm.error.fallback';
    }
}

/** Returns the localized message key for a rejected search query. */
function getSearchErrorMessage<TKey extends OnyxKey>(response: Response<TKey>): TranslationPaths {
    switch (response.UUID) {
        case CONST.SEARCH.QUERY_ERROR_UUID.TOO_MANY_KEYWORDS:
            return 'search.searchResults.tooManyKeywords';
        case CONST.SEARCH.QUERY_ERROR_UUID.INVALID_REPORT_ID:
            return 'search.searchResults.invalidReportID';
        case CONST.SEARCH.QUERY_ERROR_UUID.UNSUPPORTED_FILTER:
            return 'search.searchResults.unsupportedFilter';
        case CONST.SEARCH.QUERY_ERROR_UUID.UNSUPPORTED_FILTER_FOR_TYPE:
            return 'search.searchResults.unsupportedFilterForType';
        default:
            return 'errorPage.wrongTypeSubtitle';
    }
}

/**
 * Creates an error object with a timestamp (in microseconds) as the key and the translated error message as the value.
 * @param error - The translation key for the error message.
 */
function getMicroSecondOnyxErrorWithTranslationKey(error: TranslationPaths, errorKey?: number): Errors {
    return {[errorKey ?? DateUtils.getMicroseconds()]: translate(IntlStore.getCurrentLocale(), error)};
}

/**
 * Returns the server's message when it was written for the user. Only those errors have a UUID, and the others can hold internal details.
 */
function getUserFacingServerMessage(response?: Pick<Response<OnyxKey>, 'message' | 'UUID'>): string | undefined {
    return response?.UUID ? response.message?.trim() || undefined : undefined;
}

/**
 * Creates an error object with a timestamp (in microseconds) as the key and the translation key as the value.
 * @param translationKey - The translation key for the error message.
 */
function getMicroSecondTranslationErrorWithTranslationKey(translationKey: TranslationPaths, errorKey?: number): TranslationKeyErrors {
    return {[errorKey ?? DateUtils.getMicroseconds()]: {translationKey}};
}

/**
 * Creates an error object with a timestamp (in microseconds) as the key and the error message as the value.
 * @param error - The error message.
 */
function getMicroSecondOnyxErrorWithMessage(error: string, errorKey?: number): Errors {
    return {[errorKey ?? DateUtils.getMicroseconds()]: error};
}

/**
 * Method used to get an error object with microsecond as the key and an object as the value.
 * @param error - error key or message to be saved
 */
function getMicroSecondOnyxErrorObject(error: Errors, errorKey?: number): ErrorFields {
    return {[errorKey ?? DateUtils.getMicroseconds()]: error};
}

/**
 * Extracts a string message from an unknown error value.
 * Use this in catch blocks where the caught value has type `unknown`.
 */
function getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

/**
 * Extracts the code that native modules attach to the errors they reject with.
 * Log it instead of the message when the message can hold user data, like a file error that names the file.
 */
function getErrorCode(error: unknown): string | undefined {
    return error instanceof Error && 'code' in error ? String(error.code) : undefined;
}

// We can assume that if error is a string, it has already been translated because it is server error
function getErrorMessageWithTranslationData(error: string | null): string {
    return error ?? '';
}

type OnyxDataWithErrors = {
    errors?: Errors | null;
};

function getLatestErrorMessage<TOnyxData extends OnyxDataWithErrors>(onyxData: OnyxEntry<TOnyxData> | null): string {
    const errors = onyxData?.errors ?? {};

    if (Object.keys(errors).length === 0) {
        return '';
    }

    const key = Object.keys(errors).sort().reverse().at(0) ?? '';
    return getErrorMessageWithTranslationData(errors[key] ?? '');
}

function getLatestErrorMessageField<TOnyxData extends OnyxDataWithErrors>(onyxData: OnyxEntry<TOnyxData>): Errors {
    const errors = onyxData?.errors ?? {};

    if (isEmptyValueObject(errors)) {
        return {};
    }
    // Receipt errors are handled separately by MoneyRequestReceiptView and DotIndicatorMessage
    // and should never surface as a generic text error via this utility.
    const filteredKeys = Object.keys(errors)
        .filter((k) => !isReceiptError(errors[k]))
        .sort()
        .reverse();

    const key = filteredKeys.at(0) ?? '';
    if (!key) {
        return {};
    }

    const currentLocale = IntlStore.getCurrentLocale();

    if (errors[key] === CONST.ERROR.BANK_ACCOUNT_SAME_DEPOSIT_AND_WITHDRAWAL_ERROR) {
        return {key: translate(currentLocale, 'bankAccount.error.sameDepositAndWithdrawalAccount')};
    }

    return {key: errors[key]};
}

type OnyxDataWithErrorFields = {
    errorFields?: ErrorFields;
};

function getLatestErrorField<TOnyxData extends OnyxDataWithErrorFields>(onyxData: OnyxEntry<TOnyxData>, fieldName: string): Errors {
    const errorsForField = onyxData?.errorFields?.[fieldName] ?? {};

    if (isEmptyValueObject(errorsForField)) {
        return {};
    }

    const key = Object.keys(errorsForField).sort().reverse().at(0) ?? '';
    return {[key]: getErrorMessageWithTranslationData(errorsForField[key])};
}

function getEarliestErrorField<TOnyxData extends OnyxDataWithErrorFields>(onyxData: OnyxEntry<TOnyxData>, fieldName: string): Errors {
    const errorsForField = onyxData?.errorFields?.[fieldName] ?? {};

    if (isEmptyValueObject(errorsForField)) {
        return {};
    }

    const key = Object.keys(errorsForField).sort().at(0) ?? '';
    return {[key]: getErrorMessageWithTranslationData(errorsForField[key])};
}

/**
 * Method used to get the latest error field for any field
 */
function getLatestErrorFieldForAnyField<TOnyxData extends OnyxDataWithErrorFields>(onyxData: OnyxEntry<TOnyxData>): Errors {
    const errorFields = onyxData?.errorFields ?? {};

    if (isEmptyValueObject(errorFields)) {
        return {};
    }

    const fieldNames = Object.keys(errorFields);
    const latestErrorFields = fieldNames.map((fieldName) => getLatestErrorField(onyxData, fieldName));
    return latestErrorFields.reduce((acc, error) => Object.assign(acc, error), {});
}

function getLatestError(errors?: Errors): Errors {
    if (!errors || isEmptyValueObject(errors)) {
        return {};
    }

    const key = Object.keys(errors).sort().reverse().at(0) ?? '';
    return {[key]: getErrorMessageWithTranslationData(errors[key])};
}

/**
 * Method used to attach already translated message
 * @param errors - An object containing current errors in the form
 * @returns Errors in the form of {timestamp: message}
 */
function getErrorsWithTranslationData(errors: Errors): Errors {
    if (!errors) {
        return {};
    }

    if (typeof errors === 'string') {
        // eslint-disable-next-line hosted/naming-convention
        return {'0': getErrorMessageWithTranslationData(errors)};
    }

    return mapValues(errors, getErrorMessageWithTranslationData);
}

/**
 * Method used to generate error message for given inputID
 * @param errors - An object containing current errors in the form
 * @param message - Message to assign to the inputID errors
 */
function addErrorMessage(errors: Errors, inputID?: string | null, message?: string | null) {
    if (!message || !inputID) {
        return;
    }

    const errorList = errors;
    const error = errorList[inputID];

    if (!error) {
        errorList[inputID] = message;
    } else if (typeof error === 'string') {
        errorList[inputID] = `${error}\n${message}`;
    }
}

/**
 * Check if the error includes a receipt.
 */
function isReceiptError(message: unknown): message is ReceiptError {
    if (!isRecord(message)) {
        return false;
    }
    if (Object.keys(message).length === 0) {
        return false;
    }
    return (message.error ?? '') === CONST.IOU.RECEIPT_ERROR;
}

/**
 * Check if the error includes a translation key.
 */
function isTranslationKeyError(message: unknown): message is TranslationKeyError {
    if (!isRecord(message)) {
        return false;
    }
    if (Object.keys(message).length !== 1) {
        return false;
    }
    return message.translationKey !== undefined;
}

function isNonEmptyStringError(error: unknown): error is string {
    return typeof error === 'string' && error.trim().length > 0;
}

/** Returns the latest string error with empty entries ignored from an error map that may also contain ReceiptError entries. */
function getLatestStringErrorMessage(errors: unknown): string | undefined {
    if (!isRecord(errors)) {
        return undefined;
    }

    const latestKey = Object.keys(errors)
        .sort()
        .reverse()
        .find((key) => isNonEmptyStringError(errors[key]));

    if (!latestKey) {
        return undefined;
    }

    const error = errors[latestKey];
    return isNonEmptyStringError(error) ? error : undefined;
}

export {
    addErrorMessage,
    getAuthenticateErrorMessage,
    getSearchErrorMessage,
    getUserFacingServerMessage,
    getEarliestErrorField,
    getErrorCode,
    getErrorMessage,
    getErrorsWithTranslationData,
    getLatestErrorField,
    getLatestErrorFieldForAnyField,
    getLatestErrorMessage,
    getLatestErrorMessageField,
    getLatestError,
    getLatestStringErrorMessage,
    getMicroSecondOnyxErrorWithTranslationKey,
    getMicroSecondOnyxErrorWithMessage,
    getMicroSecondOnyxErrorObject,
    isReceiptError,
    isTranslationKeyError,
    getMicroSecondTranslationErrorWithTranslationKey,
};

export type {OnyxDataWithErrors};
