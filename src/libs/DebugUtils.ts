/* eslint-disable default-case */
/* eslint-disable max-classes-per-file */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {Policy, Report, ReportAction, ReportActions, ReportMetadata, ReportNameValuePairs, Transaction, TransactionViolation} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type {Comment} from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {isMatch, isValid} from 'date-fns';
import {SafeString} from 'expensify-common';

import {getObjectKeys, hasOwnKey, isRecord} from './ObjectUtils';
import {getLinkedTransactionID} from './ReportActionsUtils';
import {getReasonAndReportActionThatRequiresAttention, reasonForReportToBeInOptionList} from './ReportUtils';
import {isRuleFilterComparison, isRuleFilterNode} from './RuleUtils';
import SidebarUtils from './SidebarUtils';
import {getTransactionID as TransactionUtilsGetTransactionID} from './TransactionUtils';

class NumberError extends SyntaxError {
    constructor() {
        super('debug.invalidValue', {
            cause: {expectedValues: 'number | undefined | ""'},
        });
    }
}

class ArrayError extends SyntaxError {
    constructor(arrayType: string | Record<string, unknown>) {
        super('debug.invalidValue', {
            cause: {
                expectedValues: `[${typeof arrayType === 'object' ? stringifyJSON(arrayType) : arrayType}]`,
            },
        });
    }
}

class ObjectError extends SyntaxError {
    constructor(type: Record<string, unknown>) {
        super('debug.invalidValue', {
            cause: {
                expectedValues: `${stringifyJSON(type)} | undefined | ''`,
            },
        });
    }
}

type ObjectType<T extends Record<string, unknown>> = Record<keyof T, 'string' | 'number' | 'object' | 'array' | 'boolean' | ConstantEnum>;

type ConstantEnum = Record<string, string | number | boolean | Record<string, string | number | boolean>>;

type PropertyTypes = Array<'string' | 'number' | 'object' | 'boolean' | 'undefined'>;

type ArrayTypeFromOnyxDefinition<T> = T extends unknown[] ? NonNullable<T[number]> : never;

type ArrayElement<TOnyx extends Record<string, unknown>, K extends keyof TOnyx> = ArrayTypeFromOnyxDefinition<Required<TOnyx>[K]>;

type KeysOfUnion<T> = T extends T ? keyof T : never;

type ObjectElement<TOnyx, K extends keyof TOnyx, TCollectionKey extends string | number | undefined = undefined> =
    Required<TOnyx>[K] extends Record<string | number, infer ValueType>
        ? TCollectionKey extends string | number
            ? {[ValueTypeKey in KeysOfUnion<ValueType>]: ValueType[ValueTypeKey]}
            : {
                  [ElementKey in KeysOfUnion<Required<TOnyx>[K]>]: Required<Required<TOnyx>[K]>[ElementKey];
              }
        : never;

const OPTIONAL_BOOLEAN_STRINGS = ['true', 'false', 'undefined'];

const REPORT_REQUIRED_PROPERTIES: Array<keyof Report | keyof ReportNameValuePairs> = ['reportID'] satisfies Array<keyof Report | keyof ReportNameValuePairs>;

const REPORT_ACTION_REQUIRED_PROPERTIES: Array<keyof ReportAction> = ['reportActionID', 'created', 'actionName'] satisfies Array<keyof ReportAction>;

const REPORT_ACTION_NUMBER_PROPERTIES: Array<keyof ReportAction> = [
    'sequenceNumber',
    'actorAccountID',
    'accountID',
    'childCommenterCount',
    'childVisibleActionCount',
    'childManagerAccountID',
    'childOwnerAccountID',
    'childLastActorAccountID',
    'childMoneyRequestCount',
    'delegateAccountID',
    'adminAccountID',
    'supportAccountID',
    'reportActionTimestamp',
    'timestamp',
] satisfies Array<keyof ReportAction>;

const TRANSACTION_REQUIRED_PROPERTIES: Array<keyof Transaction> = ['transactionID', 'reportID', 'amount', 'created', 'currency', 'merchant'] satisfies Array<keyof Transaction>;

const TRANSACTION_VIOLATION_REQUIRED_PROPERTIES: Array<keyof TransactionViolation> = ['type', 'name'] satisfies Array<keyof TransactionViolation>;

function stringifyJSON(data: Record<string, unknown> | unknown[] | null) {
    return JSON.stringify(data, null, 6);
}

function parseJSON(json: string) {
    return JSON.parse(json.replaceAll('\n', '')) as unknown;
}

/**
 * Converts onyx data into string representation.
 *
 * @param data - data to be converted into string
 * @returns converted data
 */
function onyxDataToString(data: OnyxEntry<unknown>) {
    if (data === undefined) {
        return 'undefined';
    }

    if (data === null || Array.isArray(data) || isRecord(data)) {
        return stringifyJSON(data);
    }

    return SafeString(data);
}

type OnyxDataType = 'number' | 'object' | 'string' | 'boolean' | 'undefined';

/** The value types the Debug pages can convert between text and Onyx data */
const ONYX_DATA_TYPES: readonly OnyxDataType[] = ['number', 'object', 'string', 'boolean', 'undefined'];

/**
 * Converted strings into the expected onyx data type.
 *
 * @param data - string representation of the data is going to be converted
 * @param type - expected type
 * @returns conversion result of data into the expected type
 * @throws {SyntaxError} if type is object but the provided string does not represent an object
 */
function stringToOnyxData(data: string, type?: OnyxDataType): unknown {
    if (isEmptyValue(data)) {
        return data;
    }

    let onyxData;

    switch (type) {
        case 'number':
            onyxData = Number(data);
            break;
        case 'object':
            onyxData = parseJSON(data);
            break;
        case 'boolean':
            onyxData = data === 'true';
            break;
        case 'undefined':
            onyxData = null;
            break;
        default:
            onyxData = data;
    }

    return onyxData;
}

/**
 * Compares string representation of onyx data with the original data, using type conversion
 *
 * @param text - string representation
 * @param data - original data
 * @returns whether or not the string representation is equal to the original data
 */
function compareStringWithOnyxData(text: string, data: OnyxEntry<unknown>) {
    if (data === undefined) {
        return text === 'undefined';
    }

    if (data === null || Array.isArray(data) || isRecord(data)) {
        return text === stringifyJSON(data);
    }

    return text === SafeString(data);
}

/**
 * Determines the number of lines needed to display the data.
 *
 * @param data - string representation
 * @returns number of lines needed to display the data
 */
function getNumberOfLinesFromString(data: string) {
    return data.split('\n').length || 1;
}

function isOnyxDataType(value: string): value is OnyxDataType {
    return ONYX_DATA_TYPES.some((type) => type === value);
}

/**
 * Returns the message to show for an error thrown by a Debug validator. Errors we don't throw ourselves (e.g. a JSON.parse
 * SyntaxError) keep their own message.
 */
function getValidationErrorMessage(error: unknown, translate: LocalizedTranslate): string {
    if (!(error instanceof Error)) {
        return String(error);
    }

    const {message, cause} = error;
    if (message === 'debug.missingValue') {
        return translate('debug.missingValue');
    }
    if (message === 'debug.invalidValue' && isRecord(cause) && typeof cause.expectedValues === 'string') {
        return translate('debug.invalidValue', {expectedValues: cause.expectedValues});
    }
    if (message === 'debug.missingProperty' && isRecord(cause) && typeof cause.propertyName === 'string') {
        return translate('debug.missingProperty', {propertyName: cause.propertyName});
    }
    if (message === 'debug.invalidProperty' && isRecord(cause) && typeof cause.propertyName === 'string' && typeof cause.expectedType === 'string') {
        return translate('debug.invalidProperty', {propertyName: cause.propertyName, expectedType: cause.expectedType});
    }
    return message;
}

/**
 * Converts every value from an onyx data object into it's string representation, to be used as draft data.
 *
 * @param data - onyx data object
 * @returns converted data object
 */
function onyxDataToDraftData(data: OnyxEntry<Record<string, unknown>>) {
    return Object.fromEntries(Object.entries(data ?? {}).map(([key, value]) => [key, onyxDataToString(value)]));
}

/**
 * Whether a string representation is an empty value
 *
 * @param value - string representation
 * @returns whether the value is an empty value
 */
function isEmptyValue(value: string): boolean {
    switch (value) {
        case 'undefined':
        case 'null':
        case '':
            return true;
        default:
            return false;
    }
}

/**
 * Validates if a string is a valid representation of a number.
 */
function validateNumber(value: string) {
    if (isEmptyValue(value) || (!value.includes(' ') && !Number.isNaN(Number(value)))) {
        return;
    }

    throw new NumberError();
}

/**
 * Validates if a string is a valid representation of a boolean.
 */
function validateBoolean(value: string) {
    if (OPTIONAL_BOOLEAN_STRINGS.includes(value)) {
        return;
    }

    throw new SyntaxError('debug.invalidValue', {
        cause: {expectedValues: OPTIONAL_BOOLEAN_STRINGS.join(' | ')},
    });
}

/**
 * Validates if a string is a valid representation of a date.
 */
function validateDate(value: string) {
    if (isEmptyValue(value) || ((isMatch(value, CONST.DATE.FNS_DB_FORMAT_STRING) || isMatch(value, CONST.DATE.FNS_FORMAT_STRING)) && isValid(new Date(value)))) {
        return;
    }

    throw new SyntaxError('debug.invalidValue', {
        cause: {expectedValues: CONST.DATE.FNS_DB_FORMAT_STRING},
    });
}

/**
 * The values an enum accepts, as the text a user types
 */
function getConstantEnumValues(constEnum: ConstantEnum): string[] {
    return Object.values(constEnum).flatMap((val) => {
        if (val && typeof val === 'object') {
            return Object.values(val).map(String);
        }
        return String(val);
    });
}

/**
 * Keeps the expected-values message the same for invalid text and for JSON that is not text
 */
function getInvalidConstantEnumError(enumValues: string[]): SyntaxError {
    return new SyntaxError('debug.invalidValue', {
        cause: {expectedValues: `${enumValues.join(' | ')} | undefined`},
    });
}

/**
 * Validates if a string is a valid representation of an enum value.
 */
function validateConstantEnum(value: string, constEnum: ConstantEnum) {
    const enumValues = getConstantEnumValues(constEnum);

    if (isEmptyValue(value) || enumValues.includes(value)) {
        return;
    }

    throw getInvalidConstantEnumError(enumValues);
}

/**
 * Validates if a string is a valid representation of an array.
 */
function validateArray<T extends 'string' | 'number' | 'boolean' | Record<string, unknown> | 'constantEnum' = 'string'>(
    value: string,
    arrayType: T extends Record<string, unknown>
        ? Record<keyof T, 'string' | 'number' | 'object' | 'boolean' | 'array' | PropertyTypes | ConstantEnum>
        : T extends 'constantEnum'
          ? ConstantEnum
          : T,
) {
    if (isEmptyValue(value)) {
        return;
    }

    const parsedArray = parseJSON(value);

    if (!Array.isArray(parsedArray)) {
        throw new ArrayError(arrayType);
    }

    const array: unknown[] = parsedArray;

    for (const element of array) {
        // Element is an object
        if (element && typeof element === 'object' && typeof arrayType === 'object') {
            // A property type, or an enum value when the array holds enum values
            const expectedTypes: Partial<Record<string, string | number | boolean | PropertyTypes | ConstantEnum>> = arrayType;
            for (const [key, val] of Object.entries(element)) {
                const expectedType = expectedTypes[key];
                // Property is a constant enum, so we apply validateConstantEnum
                if (typeof expectedType === 'object' && !Array.isArray(expectedType)) {
                    validateConstantEnum(String(val), expectedType);
                    continue;
                }
                // Expected property type is array
                if (expectedType === 'array') {
                    // Property type is not array
                    if (!Array.isArray(val)) {
                        throw new ArrayError(arrayType);
                    }
                    continue;
                }
                // Property type is not one of the valid types
                if (Array.isArray(expectedType) ? !expectedType.some((propertyType) => propertyType === typeof val) : typeof val !== expectedType) {
                    throw new ArrayError(arrayType);
                }
            }
            continue;
        }
        // Element is a constant enum
        if (typeof arrayType === 'object') {
            // Element doesn't exist in enum
            if (!Object.values(arrayType).includes(element)) {
                throw new ArrayError(arrayType);
            }
            continue;
        }
        // Element is not a valid type
        if (typeof element !== arrayType) {
            throw new ArrayError(arrayType);
        }
    }
}

/**
 * Validates if a string is a valid representation of an object.
 */
function validateObject<T extends Record<string, unknown>>(value: string, type: ObjectType<T>, collectionIndexType?: 'string' | 'number') {
    if (isEmptyValue(value)) {
        return;
    }

    const expectedType = collectionIndexType
        ? {
              [collectionIndexType]: type,
          }
        : type;

    const object = parseJSON(value);

    if (!isRecord(object)) {
        throw new ObjectError(expectedType);
    }

    if (collectionIndexType) {
        for (const key of Object.keys(object)) {
            try {
                if (collectionIndexType === 'number') {
                    validateNumber(key);
                }
            } catch (e) {
                throw new ObjectError(expectedType);
            }
        }
    }

    const tests: unknown[] = collectionIndexType ? Object.values(object) : [object];

    for (const test of tests) {
        if (!isRecord(test)) {
            throw new ObjectError(expectedType);
        }

        for (const [key, val] of Object.entries(test)) {
            if (val === null) {
                continue;
            }
            const expectedValueType = type[key];
            // val is a constant enum
            if (typeof expectedValueType === 'object') {
                // A JSON value that is not text, such as a number where the enum expects its text, is not one of the enum's values
                if (typeof val !== 'string') {
                    throw getInvalidConstantEnumError(getConstantEnumValues(expectedValueType));
                }
                validateConstantEnum(val, expectedValueType);
                continue;
            }
            if (expectedValueType === 'array' ? !Array.isArray(val) : typeof val !== expectedValueType) {
                throw new ObjectError(expectedType);
            }
        }
    }
}

/**
 * Validates that a value is a flat object mapping string keys to string values (e.g. Record<string, string>).
 */
function validateStringRecord(value: string) {
    if (isEmptyValue(value)) {
        return;
    }

    const object = parseJSON(value);
    if (typeof object !== 'object' || object === null || Array.isArray(object) || Object.values(object).some((val) => typeof val !== 'string')) {
        throw new SyntaxError('debug.invalidValue', {
            cause: {expectedValues: 'Record<string, string> | undefined'},
        });
    }
}

/**
 * Validates if a string is a valid representation of a string.
 */
function validateString(value: string) {
    if (isEmptyValue(value)) {
        return;
    }

    try {
        const parsedValue = parseJSON(value);

        if (typeof parsedValue === 'object') {
            throw new SyntaxError('debug.invalidValue', {
                cause: {expectedValues: 'string | undefined'},
            });
        }
    } catch (e) {
        // Only propagate error if value is a string representation of an object or array
        if (e instanceof SyntaxError && e.cause) {
            throw e;
        }
    }
}

/**
 * Execute validation of a union type (e.g. Record<string, string> | Array<string>)
 */
function unionValidation(firstValidation: () => void, secondValidation: () => void) {
    try {
        firstValidation();
    } catch (e) {
        secondValidation();
    }
}

/**
 * Validates if a property of Report is of the expected type
 *
 * @param key - property key
 * @param value - value provided by the user
 */
function validateReportDraftProperty(key: keyof Report | keyof ReportNameValuePairs, value: string) {
    if (REPORT_REQUIRED_PROPERTIES.includes(key) && isEmptyValue(value)) {
        throw SyntaxError('debug.missingValue');
    }
    switch (key) {
        case 'avatarUrl':
        case 'created':
        case 'submitted':
        case 'approved':
        case 'paid':
        case 'lastMessageText':
        case 'lastVisibleActionCreated':
        case 'lastReadTime':
        case 'manuallyMarkedUnreadReportActionID':
        case 'lastMentionedTime':
        case 'policyAvatar':
        case 'policyName':
        case 'oldPolicyName':
        case 'description':
        case 'policyID':
        case 'reportName':
        case 'reportID':
        case 'chatReportID':
        case 'type':
        case 'parentReportID':
        case 'parentReportActionID':
        case 'lastVisibleActionLastModified':
        case 'lastMessageHtml':
        case 'currency':
        case 'iouReportID':
        case 'preexistingReportID':
        case 'private_isArchived':
        case 'welcomeMessage':
        case 'origin':
        case 'originalID':
        case 'billID':
        case 'invoiceID':
        case 'conciergeFeedbackForReportActionID':
        case 'submitterUserID':
        case 'submitterPayrollID':
        case 'orderDealNumbers':
        case 'debitedCurrency':
        case 'creditedCurrency':
        case 'withdrawalIDs':
            return validateString(value);
        case 'hasOutstandingChildRequest':
        case 'isBillPayReport':
        case 'isHiddenForBillReceiver':
        case 'isAwaitingActionFromCurrentUser':
        case 'hasOutstandingChildTask':
        case 'isOwnPolicyExpenseChat':
        case 'isPinned':
        case 'hasParentAccess':
        case 'isDeletedParentAction':
        case 'isWaitingOnBankAccount':
        case 'canCancelReimbursement':
        case 'isWaitingForCancelledReimbursement':
        case 'hasReportBeenRetracted':
        case 'isCancelledIOU':
        case 'hasReportBeenReopened':
        case 'isExportedToIntegration':
        case 'hasExportError':
            return validateBoolean(value);
        case 'exportFailedTime':
        case 'lastReadSequenceNumber':
        case 'managerID':
        case 'lastActorAccountID':
        case 'ownerAccountID':
        case 'billSenderAccountID':
        case 'total':
        case 'unheldTotal':
        case 'nonReimbursableTotal':
        case 'unheldNonReimbursableTotal':
        case 'reimbursableTotal':
        case 'unheldReimbursableTotal':
        case 'transactionCount':
        case 'debitedAmount':
        case 'creditedAmount':
        case 'expensify_statementCardID':
            return validateNumber(value);
        case 'chatType':
            return validateConstantEnum(value, CONST.REPORT.CHAT_TYPE);
        case 'stateNum':
            return validateConstantEnum(value, CONST.REPORT.STATE_NUM);
        case 'statusNum':
            return validateConstantEnum(value, CONST.REPORT.STATUS_NUM);
        case 'writeCapability':
            return validateConstantEnum(value, CONST.REPORT.WRITE_CAPABILITIES);
        case 'visibility':
            return validateConstantEnum(value, CONST.REPORT.VISIBILITY);
        case 'invoiceReceiver':
            return validateObject<ObjectElement<Report, 'invoiceReceiver'>>(value, {
                type: 'string',
                policyID: 'string',
                accountID: 'string',
            });
        case 'lastActionType':
            return validateConstantEnum(value, CONST.REPORT.ACTIONS.TYPE);
        case 'participants':
            return validateObject<ObjectElement<Report, 'participants', number>>(
                value,
                {
                    role: CONST.REPORT.ROLE,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    pendingFields: 'object',
                    notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE,
                    permissions: 'array',
                },
                'number',
            );
        case 'errorFields':
            return validateObject<ObjectElement<Report, 'errorFields', string>>(value, {}, 'string');
        case 'errors':
            return validateObject<ObjectElement<Report, 'errors'>>(value, {});
        case 'privateNotes':
            return validateObject<ObjectElement<Report, 'privateNotes', number>>(
                value,
                {
                    note: 'string',
                    errors: 'string',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    pendingFields: 'object',
                },
                'number',
            );
        case 'fieldList':
            return validateObject<ObjectElement<Report, 'fieldList'>>(
                value,
                {
                    fieldID: 'string',
                    type: 'string',
                    name: 'string',
                    keys: 'array',
                    values: 'array',
                    defaultValue: 'string',
                    orderWeight: 'number',
                    deletable: 'boolean',
                    value: 'string',
                    target: 'string',
                    externalIDs: 'array',
                    disabledOptions: 'array',
                    isTax: 'boolean',
                    externalID: 'string',
                    origin: 'string',
                    defaultExternalID: 'string',
                },
                'string',
            );
        case 'permissions':
            return validateArray<'constantEnum'>(value, CONST.REPORT.PERMISSIONS);
        case 'approvedAccountIDs':
            return validateArray(value, 'number');
        case 'wiseQuote':
            return validateObject<ObjectElement<Report, 'wiseQuote'>>(value, {
                wiseQuoteID: 'string',
                fee: 'number',
                rate: 'number',
                debitedAmount: 'number',
                creditedAmount: 'number',
                currency: 'string',
                paymentCurrency: 'string',
                expectedDate: 'string',
                expiresAt: 'string',
                tax: 'number',
                isFloatingRate: 'boolean',
                notices: 'array',
            });
        case 'wiseQuoteRequest':
            return validateObject<ObjectElement<Report, 'wiseQuoteRequest'>>(value, {
                full: 'boolean',
                amount: 'number',
                bankAccountID: 'number',
                isFXCostPaidByCompany: 'boolean',
                hasResponse: 'boolean',
            });
        case 'wiseQuoteError':
            return validateObject<ObjectElement<Report, 'wiseQuoteError'>>(value, {
                code: CONST.WISE.QUOTE_ERROR_CODE,
                limit: 'number',
                limitCurrency: 'string',
                paymentCurrency: 'string',
            });
        case 'nextStep':
            return validateObject<ObjectElement<Report, 'nextStep'>>(value, {
                messageKey: 'string',
                icon: 'string',
                actorAccountID: 'number',
                eta: 'object',
                iconFill: 'string',
                requiredDepositCurrency: 'string',
                requiresGlobalReimbursement: 'boolean',
                depositCurrency: 'string',
                autoExport: 'object',
            });
        case 'tripData':
            return validateObject<ObjectElement<ReportNameValuePairs, 'tripData'>>(value, {
                startDate: 'string',
                endDate: 'string',
                tripID: 'string',
                payload: 'object',
                bookingApprovalState: 'object',
            });
        case 'calendlySchedule':
            return validateObject<ObjectElement<ReportNameValuePairs, 'calendlySchedule'>>(value, {
                isLoading: 'boolean',
                data: 'object',
                errors: 'object',
            });
        case 'supportTicketCalendarLink':
            return validateString(value);
        case 'reopenedAsReportID':
            return validateString(value);
        case 'calendlyCalls':
            return validateArray<ArrayElement<ReportNameValuePairs, 'calendlyCalls'>>(value, {
                status: 'string',
                host: 'number',
                eventTime: 'string',
                eventURI: 'string',
                inserted: 'string',
            });
        case 'agentZeroProcessingRequestIndicator':
            return validateString(value);
        case 'pendingAction':
            return validateConstantEnum(value, CONST.RED_BRICK_ROAD_PENDING_ACTION);
        case 'pendingFields':
            return validateObject<ObjectElement<Report | ReportNameValuePairs, 'pendingFields'>>(value, {
                isAwaitingActionFromCurrentUser: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                description: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                privateNotes: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                currency: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                type: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                policyID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                submitterUserID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                submitterPayrollID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                orderDealNumbers: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                debitedAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                debitedCurrency: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                creditedAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                creditedCurrency: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                withdrawalIDs: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                wiseQuote: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                wiseQuoteRequest: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                wiseQuoteError: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                avatarUrl: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                chatType: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                hasOutstandingChildRequest: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                hasOutstandingChildTask: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isOwnPolicyExpenseChat: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isPinned: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                lastMessageText: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                lastVisibleActionCreated: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                lastReadTime: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                manuallyMarkedUnreadReportActionID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                lastReadSequenceNumber: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                lastMentionedTime: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                policyAvatar: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                policyName: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                oldPolicyName: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                hasParentAccess: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isDeletedParentAction: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                reportName: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                chatReportID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                stateNum: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                statusNum: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                writeCapability: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                visibility: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                invoiceReceiver: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isBillPayReport: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isHiddenForBillReceiver: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                parentReportID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                parentReportActionID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                managerID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                lastVisibleActionLastModified: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                lastMessageHtml: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                lastActorAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                lastActionType: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                ownerAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                billSenderAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                participants: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                total: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                unheldTotal: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                unheldNonReimbursableTotal: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                reimbursableTotal: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                unheldReimbursableTotal: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isWaitingOnBankAccount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                canCancelReimbursement: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isWaitingForCancelledReimbursement: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isCancelledIOU: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                hasReportBeenRetracted: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                hasReportBeenReopened: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                approvedAccountIDs: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                submitted: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                approved: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                paid: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isExportedToIntegration: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                hasExportError: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                export: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                iouReportID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                preexistingReportID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                nonReimbursableTotal: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                fieldList: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                permissions: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                tripData: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                private_isArchived: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                addWorkspaceRoom: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                avatar: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                partial: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                preview: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                welcomeMessage: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                errors: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                createReport: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                exportFailedTime: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                calendlySchedule: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                calendlyCalls: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                agentZeroProcessingRequestIndicator: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                // eslint-disable-next-line hosted/naming-convention
                expensify_text_title: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                created: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                transactionCount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                origin: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                originalID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                billID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                invoiceID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                conciergeFeedbackForReportActionID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                supportTicketCalendarLink: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                reopenedAsReportID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                // eslint-disable-next-line hosted/naming-convention -- Auth stores this NVP under the key expensify_statementCardID
                expensify_statementCardID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
            });
        case 'expensify_text_title':
            return validateObject<ObjectElement<ReportNameValuePairs, 'expensify_text_title'>>(value, {
                fieldID: 'string',
                type: 'string',
                name: 'string',
                keys: 'array',
                values: 'array',
                defaultValue: 'string',
                orderWeight: 'number',
                deletable: 'boolean',
                value: 'string',
                target: 'string',
                externalIDs: 'array',
                disabledOptions: 'array',
                isTax: 'boolean',
                externalID: 'string',
                origin: 'string',
                defaultExternalID: 'string',
            });
    }
}

/** Every property of ReportAction: the compiler fails here when one is added, renamed or removed */
const REPORT_ACTION_KEYS = {
    reportActionID: true,
    sequenceNumber: true,
    actionName: true,
    actorAccountID: true,
    submitterEmail: true,
    actor: true,
    person: true,
    created: true,
    isLoading: true,
    avatar: true,
    automatic: true,
    shouldShow: true,
    childReportID: true,
    childReportName: true,
    childType: true,
    accountID: true,
    childOldestFourAccountIDs: true,
    childCommenterCount: true,
    childLastVisibleActionCreated: true,
    childVisibleActionCount: true,
    parentReportID: true,
    childManagerAccountID: true,
    childOwnerAccountID: true,
    childStatusNum: true,
    childStateNum: true,
    childLastMoneyRequestComment: true,
    childLastActorAccountID: true,
    childMoneyRequestCount: true,
    isFirstItem: true,
    isAttachmentOnly: true,
    isAttachmentWithText: true,
    receipt: true,
    lastModified: true,
    delegateAccountID: true,
    errors: true,
    error: true,
    childRecentReceiptTransactionIDs: true,
    reportID: true,
    linkMetadata: true,
    childReportNotificationPreference: true,
    isNewestReportAction: true,
    isOptimisticAction: true,
    isOriginalReportDeleted: true,
    adminAccountID: true,
    supportAccountID: true,
    whisperedToAccountIDs: true,
    reportActionTimestamp: true,
    timestamp: true,
    pendingAction: true,
    pendingFields: true,
    originalMessage: true,
    message: true,
    previousMessage: true,
} satisfies Record<keyof ReportAction, true>;

/**
 * Checks that a key read from the JSON the user provided is a property of ReportAction
 */
function isReportActionKey(key: string): key is keyof ReportAction {
    return Object.hasOwn(REPORT_ACTION_KEYS, key);
}

/**
 * Validates if a property of ReportAction is of the expected type
 *
 * @param key - property key
 * @param value - value provided by the user
 */
function validateReportActionDraftProperty(key: keyof ReportAction, value: string) {
    if (REPORT_ACTION_REQUIRED_PROPERTIES.includes(key) && isEmptyValue(value)) {
        throw SyntaxError('debug.missingValue');
    }
    switch (key) {
        case 'reportID':
        case 'reportActionID':
        case 'parentReportID':
        case 'childReportID':
        case 'childReportName':
        case 'childType':
        case 'childOldestFourAccountIDs':
        case 'childLastVisibleActionCreated':
        case 'actor':
        case 'submitterEmail':
        case 'avatar':
        case 'childLastMoneyRequestComment':
        case 'reportActionTimestamp':
        case 'timestamp':
        case 'error':
            return validateString(value);
        case 'actorAccountID':
        case 'sequenceNumber':
        case 'accountID':
        case 'childCommenterCount':
        case 'childVisibleActionCount':
        case 'childManagerAccountID':
        case 'childOwnerAccountID':
        case 'childLastActorAccountID':
        case 'childMoneyRequestCount':
        case 'adminAccountID':
        case 'delegateAccountID':
        case 'supportAccountID':
            return validateNumber(value);
        case 'isLoading':
        case 'automatic':
        case 'shouldShow':
        case 'isFirstItem':
        case 'isAttachmentOnly':
        case 'isAttachmentWithText':
        case 'isNewestReportAction':
        case 'isOptimisticAction':
        case 'isOriginalReportDeleted':
            return validateBoolean(value);
        case 'created':
        case 'lastModified':
            return validateDate(value);
        case 'errors':
            return validateObject<ObjectElement<ReportAction, 'errors'>>(value, {});
        case 'pendingAction':
            return validateConstantEnum(value, CONST.RED_BRICK_ROAD_PENDING_ACTION);
        case 'pendingFields':
            return validateObject<ObjectElement<ReportAction, 'pendingFields'>>(value, {
                reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                reportActionID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                parentReportID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                errors: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                sequenceNumber: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                actionName: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                actorAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                submitterEmail: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                actor: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                person: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                created: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isLoading: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                avatar: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                automatic: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                shouldShow: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childReportID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childReportName: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childType: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                accountID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childOldestFourAccountIDs: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childCommenterCount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childLastVisibleActionCreated: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childVisibleActionCount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childManagerAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childOwnerAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childStatusNum: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childStateNum: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childLastMoneyRequestComment: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childLastActorAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childMoneyRequestCount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isFirstItem: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isAttachmentOnly: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isAttachmentWithText: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                receipt: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                lastModified: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                delegateAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                error: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childRecentReceiptTransactionIDs: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                linkMetadata: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                childReportNotificationPreference: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isNewestReportAction: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isOptimisticAction: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                isOriginalReportDeleted: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                adminAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                supportAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                whisperedToAccountIDs: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                reportActionTimestamp: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                timestamp: CONST.RED_BRICK_ROAD_PENDING_ACTION,
            });
        case 'actionName':
            return validateConstantEnum(value, CONST.REPORT.ACTIONS.TYPE);
        case 'person':
            return validateArray<ArrayElement<ReportAction, 'person'>>(value, {
                type: 'string',
                text: 'string',
                style: 'string',
            });
        case 'childStatusNum':
            return validateConstantEnum(value, CONST.REPORT.STATUS_NUM);
        case 'childStateNum':
            return validateConstantEnum(value, CONST.REPORT.STATE_NUM);
        case 'receipt':
            return validateObject<ObjectElement<ReportAction, 'receipt'>>(value, {
                state: 'string',
                type: 'string',
                name: 'string',
                receiptID: 'string',
                source: 'string',
                localSource: 'string',
                filename: 'string',
                reservationList: 'string',
                isTestReceipt: 'boolean',
                isTestDriveReceipt: 'boolean',
                thumbnail: 'string',
                receiptTraceId: 'string',
                receiptEnqueuedAt: 'number',
                hotelReservationStartDate: 'string',
                hotelReservationEndDate: 'string',
                pageCount: 'number',
                pages: 'array',
                cameraMode: CONST.RECEIPT.CAMERA_MODE,
            });
        case 'childRecentReceiptTransactionIDs':
            return validateObject<ObjectElement<ReportAction, 'childRecentReceiptTransactionIDs'>>(value, {}, 'string');
        case 'linkMetadata':
            return validateArray<ArrayElement<ReportAction, 'linkMetadata'>>(value, {
                url: 'string',
                image: 'object',
                description: 'string',
                title: 'string',
                publisher: 'string',
                logo: 'object',
            });
        case 'childReportNotificationPreference':
            return validateConstantEnum(value, CONST.REPORT.NOTIFICATION_PREFERENCE);
        case 'whisperedToAccountIDs':
            return validateArray(value, 'number');
        case 'message':
            return unionValidation(
                () =>
                    validateArray<ArrayElement<ReportAction, 'message'>>(value, {
                        text: 'string',
                        html: 'string',
                        type: 'string',
                        isDeletedParentAction: 'boolean',
                        policyID: 'string',
                        reportID: 'string',
                        currency: 'string',
                        amount: 'number',
                        style: 'string',
                        target: 'string',
                        href: 'string',
                        iconUrl: 'string',
                        isEdited: 'boolean',
                        isReversedTransaction: 'boolean',
                        whisperedTo: 'array',
                        moderationDecision: 'object',
                        translationKey: 'string',
                        taskReportID: 'string',
                        cancellationReason: 'string',
                        expenseReportID: 'string',
                        resolution: {
                            ...CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION,
                            ...CONST.REPORT.ACTIONABLE_REPORT_MENTION_WHISPER_RESOLUTION,
                        },
                        deleted: 'string',
                        bankAccountID: 'string',
                        payAsBusiness: 'string',
                    }),
                () =>
                    validateObject<ObjectElement<ReportAction, 'message'>>(value, {
                        html: 'string',
                        text: 'string',
                        amount: 'string',
                        currency: 'string',
                        type: 'string',
                        policyID: 'string',
                        reportID: 'string',
                        isDeletedParentAction: 'boolean',
                        target: 'string',
                        style: 'string',
                        href: 'string',
                        iconUrl: 'boolean',
                        isEdited: 'boolean',
                        isReversedTransaction: 'boolean',
                        whisperedTo: 'array',
                        moderationDecision: 'object',
                        translationKey: 'string',
                        taskReportID: 'string',
                        cancellationReason: 'string',
                        expenseReportID: 'string',
                        resolution: {
                            ...CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION,
                            ...CONST.REPORT.ACTIONABLE_REPORT_MENTION_WHISPER_RESOLUTION,
                        },
                        deleted: 'string',
                    }),
            );
        case 'originalMessage':
            return validateObject<ObjectElement<ReportAction, 'originalMessage'>>(value, {});
        case 'previousMessage':
            return unionValidation(
                () =>
                    validateObject<ObjectElement<ReportAction, 'previousMessage'>>(value, {
                        html: 'string',
                        text: 'string',
                        amount: 'string',
                        currency: 'string',
                        type: 'string',
                        policyID: 'string',
                        reportID: 'string',
                        style: 'string',
                        target: 'string',
                        href: 'string',
                        iconUrl: 'string',
                        isEdited: 'boolean',
                        isDeletedParentAction: 'boolean',
                        isReversedTransaction: 'boolean',
                        whisperedTo: 'array',
                        moderationDecision: 'string',
                        translationKey: 'string',
                        taskReportID: 'string',
                        cancellationReason: 'string',
                        expenseReportID: 'string',
                        resolution: 'string',
                        deleted: 'string',
                    }),
                () =>
                    validateArray<ArrayElement<ReportAction, 'previousMessage'>>(value, {
                        reportID: 'string',
                        html: 'string',
                        text: 'string',
                        amount: 'string',
                        currency: 'string',
                        type: 'string',
                        policyID: 'string',
                        style: 'string',
                        target: 'string',
                        href: 'string',
                        iconUrl: 'string',
                        isEdited: 'string',
                        isDeletedParentAction: 'string',
                        isReversedTransaction: 'string',
                        whisperedTo: 'string',
                        moderationDecision: 'string',
                        translationKey: 'string',
                        taskReportID: 'string',
                        cancellationReason: 'string',
                        expenseReportID: 'string',
                        resolution: 'string',
                        deleted: 'string',
                        bankAccountID: 'string',
                        payAsBusiness: 'string',
                    }),
            );
    }
}

/**
 * Validates if a property of Transaction is of the expected type
 *
 * @param key - property key
 * @param value - value provided by the user
 */
function validateTransactionDraftProperty(key: keyof Transaction, value: string) {
    if (TRANSACTION_REQUIRED_PROPERTIES.includes(key) && isEmptyValue(value)) {
        throw SyntaxError('debug.missingValue');
    }
    switch (key) {
        case 'reportID':
        case 'rejectFailedFromReportID':
        case 'reportName':
        case 'currency':
        case 'tag':
        case 'category':
        case 'merchant':
        case 'taxCode':
        case 'taxName':
        case 'modifiedCurrency':
        case 'modifiedMerchant':
        case 'transactionID':
        case 'parentTransactionID':
        case 'originalCurrency':
        case 'actionableWhisperReportActionID':
        case 'linkedTrackedExpenseReportID':
        case 'bank':
        case 'cardName':
        case 'feedCountry':
        case 'cardNumber':
        case 'taxValue':
        case 'groupCurrency':
        case 'policyCurrency':
        case 'transactionType':
        case 'transactionThreadReportID':
        case 'mcc':
        case 'withdrawalID':
            return validateString(value);
        case 'created':
        case 'modifiedCreated':
        case 'inserted':
        case 'posted':
            return validateDate(value);
        case 'isLoading':
        case 'billable':
        case 'reimbursable':
        case 'participantsAutoAssigned':
        case 'isFromGlobalCreate':
        case 'wasAutoCategorizeEnabledOnCreation':
        case 'isFromFloatingActionButton':
        case 'hasEReceipt':
        case 'shouldShowOriginalAmount':
        case 'managedCard':
        case 'isReusedRoute':
            return validateBoolean(value);
        case 'amount':
        case 'taxAmount':
        case 'modifiedAmount':
        case 'cardID':
        case 'originalAmount':
        case 'convertedAmount':
        case 'convertedTaxAmount':
        case 'groupAmount':
        case 'groupExchangeRate':
        case 'policyConvertedAmount':
        case 'currencyConversionRate':
            return validateNumber(value);
        case 'iouRequestType':
            return validateConstantEnum(value, CONST.IOU.REQUEST_TYPE);
        case 'selectedTransactionIDs':
            return validateArray(value, 'string');
        case 'bulkEditTagChanges':
            return validateStringRecord(value);
        case 'bulkEditPolicyID':
            return validateString(value);
        case 'bulkEditReportType':
            return validateConstantEnum(value, CONST.REPORT.TYPE);
        case 'bulkEditIOUType':
            return validateConstantEnum(value, CONST.IOU.TYPE);
        case 'bulkEditIsNegativeAmountAllowed':
            return validateBoolean(value);
        case 'participants':
            return validateArray<ArrayElement<Transaction, 'participants'>>(value, {
                accountID: 'number',
                login: 'string',
                displayName: 'string',
                isPolicyExpenseChat: 'boolean',
                isInvoiceRoom: 'boolean',
                isOwnPolicyExpenseChat: 'boolean',
                chatType: CONST.REPORT.CHAT_TYPE,
                reportID: 'string',
                policyID: 'string',
                selected: 'boolean',
                searchText: 'string',
                alternateText: 'string',
                firstName: 'string',
                keyForList: 'string',
                lastName: 'string',
                phoneNumber: 'string',
                text: 'string',
                isSelected: 'boolean',
                isSelfDM: 'boolean',
                isSender: 'boolean',
                iouType: CONST.IOU.TYPE,
                ownerAccountID: 'number',
                icons: 'array',
                avatar: 'string',
                item: 'string',
            });
        case 'errors':
            return validateObject<ObjectElement<Transaction, 'errors'>>(value, {});
        case 'errorFields':
            return validateObject<ObjectElement<Transaction, 'errorFields'>>(
                value,
                {
                    route: 'object',
                },
                'string',
            );
        case 'pendingAction':
            return validateConstantEnum(value, CONST.RED_BRICK_ROAD_PENDING_ACTION);
        case 'pendingFields':
            return validateObject<ObjectElement<Transaction, 'pendingFields'>>(
                value,
                {
                    attributes: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    subRates: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    comment: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    hold: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    vendor: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    waypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    isLoading: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    type: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    customUnit: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    units: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    source: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    originalTransactionID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    splits: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    dismissedViolations: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    customUnitID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    customUnitRateID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    customUnitPolicyID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    quantity: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    name: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    defaultP2PRate: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    distanceUnit: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    commuterExclusion: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    commuterExclusionMethod: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    commuterExclusionType: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    reimbursableDistance: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    rateAutoUpdated: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    odometerStart: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    odometerEnd: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    odometerUnit: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    odometerStartImage: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    odometerEndImage: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    tripID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    attendees: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    amount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    taxAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    convertedAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    convertedTaxAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    taxCode: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    billable: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    category: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    created: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    currency: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    errors: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    iouRequestType: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    merchant: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    modifiedAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    modifiedAttendees: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    modifiedCreated: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    modifiedCurrency: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    modifiedMerchant: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    modifiedWaypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    participantsAutoAssigned: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    isMerchantSet: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    participants: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    receipt: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    transactionThreadReportID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    reportName: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    routes: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    commuterExclusionPreview: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    routeDistanceMeters: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    transactionID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    selectedTransactionIDs: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    bulkEditTagChanges: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    bulkEditPolicyID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    bulkEditReportType: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    bulkEditIOUType: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    bulkEditIsNegativeAmountAllowed: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    tag: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    transactionType: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    isFromGlobalCreate: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    wasAutoCategorizeEnabledOnCreation: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    isFromFloatingActionButton: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    taxRate: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    parentTransactionID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    reimbursable: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    cardID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    status: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    hasEReceipt: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    mcc: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    mccGroup: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    modifiedMCCGroup: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    originalAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    originalCurrency: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    splitShares: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    shouldShowOriginalAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    actionableWhisperReportActionID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    linkedTrackedExpenseReportAction: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    linkedTrackedExpenseReportID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    bank: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    liabilityType: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    forceReimbursable: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    cardName: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    feedCountry: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    cardNumber: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    managedCard: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    posted: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    inserted: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    accountant: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    splitExpenses: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    isDemoTransaction: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    splitExpensesTotal: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    taxValue: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    taxName: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    pendingAutoCategorizationTime: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    groupAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    groupCurrency: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    groupExchangeRate: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    policyConvertedAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    policyCurrency: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    currencyConversionRate: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    splitsStartDate: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    splitsEndDate: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    withdrawalID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    isAmountSet: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    isCurrencySet: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    isCreatedSet: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    hasUserEdits: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    selectedRouteKey: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    rejectFailedFromReportID: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    isReusedRoute: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                },
                'string',
            );
        case 'receipt':
            return validateObject<ObjectElement<Transaction, 'receipt'>>(value, {
                type: 'string',
                source: 'string',
                localSource: 'string',
                name: 'string',
                filename: 'string',
                state: CONST.IOU.RECEIPT_STATE,
                receiptID: 'number',
                reservationList: 'array',
                isTestReceipt: 'boolean',
                isTestDriveReceipt: 'boolean',
                thumbnail: 'string',
                receiptTraceId: 'string',
                receiptEnqueuedAt: 'number',
                hotelReservationStartDate: 'string',
                hotelReservationEndDate: 'string',
                pageCount: 'number',
                pages: 'array',
                cameraMode: CONST.RECEIPT.CAMERA_MODE,
            });
        case 'taxRate':
            return validateObject<ObjectElement<Transaction, 'taxRate'>>(value, {
                keyForList: 'string',
                text: 'string',
                data: 'object',
            });
        case 'status':
            return validateConstantEnum(value, CONST.TRANSACTION.STATUS);
        case 'comment':
            return validateObject<ObjectElement<Transaction, 'comment'>>(value, {
                comment: 'string',
                hold: 'string',
                waypoints: 'object',
                attendees: 'array',
                isLoading: 'boolean',
                type: CONST.TRANSACTION.TYPE,
                customUnit: 'object',
                source: 'string',
                originalTransactionID: 'string',
                liabilityType: CONST.TRANSACTION.LIABILITY_TYPE,
                forceReimbursable: 'boolean',
                vendor: 'object',
                splits: 'array',
                dismissedViolations: 'object',
                splitExpenses: 'array',
                isDemoTransaction: 'boolean',
                splitExpensesTotal: 'number',
                pendingAutoCategorizationTime: 'string',
                units: 'object',
                splitsStartDate: 'string',
                splitsEndDate: 'string',
                odometerStart: 'number',
                odometerEnd: 'number',
                odometerUnit: 'string',
                odometerStartImage: 'object',
                odometerEndImage: 'object',
                tripID: 'string',
                selectedRouteKey: 'string',
            });
        case 'accountant':
            return validateObject<ObjectElement<Transaction, 'accountant'>>(value, {
                accountID: 'number',
                login: 'string',
            });
        case 'modifiedAttendees':
            return validateArray<ArrayElement<Comment, 'attendees'>>(value, {
                email: 'string',
                displayName: 'string',
                avatarUrl: 'string',
            });
        case 'modifiedWaypoints':
            return validateObject<ObjectElement<Transaction, 'modifiedWaypoints'>>(
                value,
                {
                    name: 'string',
                    address: 'string',
                    lat: 'number',
                    lng: 'number',
                    keyForList: 'string',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                    street: 'string',
                    city: 'string',
                    state: 'string',
                    zipCode: 'string',
                    country: 'string',
                    street2: 'string',
                },
                'string',
            );
        case 'routes':
            return validateObject<ObjectElement<Transaction, 'routes'>>(
                value,
                {
                    distance: 'number',
                    geometry: 'object',
                },
                'string',
            );
        case 'commuterExclusionPreview':
            return validateObject<ObjectElement<Transaction, 'commuterExclusionPreview'>>(value, {
                policyID: 'string',
                hasExclusion: 'boolean',
                isWholeTripExcluded: 'boolean',
                commuteDistanceMeters: 'number',
            });
        case 'mccGroup':
            return validateConstantEnum(value, CONST.MCC_GROUPS);
        case 'modifiedMCCGroup':
            return validateConstantEnum(value, CONST.MCC_GROUPS);
        case 'splitShares':
            return validateObject<ObjectElement<Transaction, 'splitShares', number>>(
                value,
                {
                    amount: 'number',
                    isModified: 'boolean',
                },
                'number',
            );
        case 'linkedTrackedExpenseReportAction':
            return validateObject<ReportAction>(value, {
                accountID: 'number',
                message: 'string',
                created: 'string',
                error: 'string',
                avatar: 'string',
                receipt: 'object',
                reportID: 'string',
                automatic: 'boolean',
                reportActionID: 'string',
                parentReportID: 'string',
                errors: 'object',
                isLoading: 'boolean',
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION,
                pendingFields: 'object',
                sequenceNumber: 'number',
                actionName: CONST.REPORT.ACTIONS.TYPE,
                actorAccountID: 'number',
                submitterEmail: 'string',
                actor: 'string',
                person: 'array',
                shouldShow: 'boolean',
                childReportID: 'string',
                childReportName: 'string',
                childType: 'string',
                childOldestFourAccountIDs: 'string',
                childCommenterCount: 'number',
                childLastVisibleActionCreated: 'string',
                childVisibleActionCount: 'number',
                childManagerAccountID: 'number',
                childOwnerAccountID: 'number',
                childStatusNum: CONST.REPORT.STATUS_NUM,
                childStateNum: CONST.REPORT.STATE_NUM,
                childLastMoneyRequestComment: 'string',
                childLastActorAccountID: 'number',
                childMoneyRequestCount: 'number',
                isFirstItem: 'boolean',
                isAttachmentOnly: 'boolean',
                isAttachmentWithText: 'boolean',
                lastModified: 'string',
                delegateAccountID: 'number',
                childRecentReceiptTransactionIDs: 'object',
                linkMetadata: 'array',
                childReportNotificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE,
                isNewestReportAction: 'boolean',
                isOptimisticAction: 'boolean',
                isOriginalReportDeleted: 'boolean',
                adminAccountID: 'number',
                supportAccountID: 'number',
                whisperedToAccountIDs: 'array',
                reportActionTimestamp: 'string',
                timestamp: 'string',
                originalMessage: 'object',
                previousMessage: 'object',
            });
        case 'isAmountSet':
        case 'isCurrencySet':
        case 'isMerchantSet':
        case 'isCreatedSet':
        case 'hasUserEdits':
            return validateBoolean(value);
    }
}

/** Every property of TransactionViolation: the compiler fails here when one is added, renamed or removed */
const TRANSACTION_VIOLATION_KEYS = {
    type: true,
    name: true,
    data: true,
    showInReview: true,
} satisfies Record<keyof TransactionViolation, true>;

/**
 * Checks that a key read from the JSON the user provided is a property of TransactionViolation
 */
function isTransactionViolationKey(key: string): key is keyof TransactionViolation {
    return Object.hasOwn(TRANSACTION_VIOLATION_KEYS, key);
}

const TRANSACTION_VIOLATION_DATA_TYPES = {
    rejectedBy: 'string',
    rejectReason: 'string',
    formattedLimit: 'string',
    amount: 'number',
    currency: 'string',
    surcharge: 'number',
    invoiceMarkup: 'number',
    maxAge: 'number',
    tagName: 'string',
    category: 'string',
    brokenBankConnection: 'boolean',
    isAdmin: 'boolean',
    email: 'string',
    isTransactionOlderThan7Days: 'boolean',
    member: 'string',
    taxName: 'string',
    tagListIndex: 'number',
    tagListName: 'string',
    errorIndexes: 'number[]',
    pendingPattern: 'boolean',
    type: CONST.MODIFIED_AMOUNT_VIOLATION_DATA,
    displayPercentVariance: 'number',
    duplicates: 'string[]',
    rterType: CONST.RTER_VIOLATION_TYPES,
    tooltip: 'string',
    message: 'string',
    field: 'string',
    prohibitedExpenseRule: 'string | string[]',
    comment: 'string',
    cardID: 'number',
    missingFields: 'string[]',
    startDate: 'string',
    endDate: 'string',
    nights: 'number',
    ruleID: 'number',
    filters: 'RuleFilterNode',
} as const satisfies Record<keyof NonNullable<TransactionViolation['data']>, string | ConstantEnum>;

function isViolationArray(value: unknown, entryType: 'string' | 'number'): boolean {
    if (!Array.isArray(value)) {
        return false;
    }
    const entries: unknown[] = value;
    for (const entry of entries) {
        if (entryType === 'number' ? !Number.isFinite(entry) : typeof entry !== 'string') {
            return false;
        }
    }
    return true;
}

function isValidViolationFilter(value: unknown): boolean {
    // The rule helper checks for the three keys. Debug JSON can also contain invalid operators or operands at any depth.
    const operators = Object.values(CONST.SEARCH.SYNTAX_OPERATORS);
    const nodes: unknown[] = [value];
    while (nodes.length > 0) {
        const node = nodes.pop();
        if (!isRecord(node) || !isRuleFilterNode(node) || !operators.includes(node.operator)) {
            return false;
        }

        if (node.operator === CONST.SEARCH.SYNTAX_OPERATORS.AND || node.operator === CONST.SEARCH.SYNTAX_OPERATORS.OR) {
            nodes.push(node.left, node.right);
            continue;
        }

        if (!isRuleFilterComparison(node) || !node.left) {
            return false;
        }

        const hasValidOperand = typeof node.right === 'string' || Number.isFinite(node.right) || isViolationArray(node.right, 'string');
        if (!hasValidOperand) {
            return false;
        }
    }
    return true;
}

function isTransactionViolationData(data: unknown): boolean {
    if (!isRecord(data) || Object.keys(data).some((key) => !hasOwnKey(TRANSACTION_VIOLATION_DATA_TYPES, key))) {
        return false;
    }

    return getObjectKeys(TRANSACTION_VIOLATION_DATA_TYPES).every((key) => {
        const value = data[key];
        if (value === undefined) {
            return true;
        }

        const expected = TRANSACTION_VIOLATION_DATA_TYPES[key];
        switch (expected) {
            case 'number':
                // JSON.parse can return Infinity for large exponents. Saving that value would turn it into null.
                return Number.isFinite(value);
            case 'number[]':
                return isViolationArray(value, 'number');
            case 'string[]':
                return isViolationArray(value, 'string');
            case 'string | string[]':
                return typeof value === 'string' || isViolationArray(value, 'string');
            case 'RuleFilterNode':
                return isValidViolationFilter(value);
            default:
                return typeof expected === 'object' ? typeof value === 'string' && getConstantEnumValues(expected).includes(value) : typeof value === expected;
        }
    });
}

function isTransactionViolation(value: unknown): value is TransactionViolation {
    return (
        isRecord(value) &&
        Object.values(CONST.VIOLATION_TYPES).some((type) => type === value.type) &&
        Object.values(CONST.VIOLATIONS).some((name) => name === value.name) &&
        (value.showInReview === undefined || typeof value.showInReview === 'boolean') &&
        (value.data === undefined || isTransactionViolationData(value.data))
    );
}

function validateTransactionViolationDraftProperty(key: keyof TransactionViolation, value: string) {
    if (TRANSACTION_VIOLATION_REQUIRED_PROPERTIES.includes(key) && isEmptyValue(value)) {
        throw SyntaxError('debug.missingValue');
    }
    switch (key) {
        case 'type':
            return validateConstantEnum(value, CONST.VIOLATION_TYPES);

        case 'name':
            return validateConstantEnum(value, CONST.VIOLATIONS);

        case 'data':
            if (!isTransactionViolationData(parseJSON(value))) {
                throw new SyntaxError('debug.invalidValue', {cause: {expectedValues: stringifyJSON(TRANSACTION_VIOLATION_DATA_TYPES)}});
            }
            return;

        case 'showInReview':
            return validateBoolean(value);
    }
}

/**
 * Turns the error a property validator threw into the error shown for that property of the JSON
 */
function getInvalidPropertyError(propertyName: string, error: unknown): Error {
    const cause = error instanceof Error && isRecord(error.cause) ? error.cause : undefined;
    if (typeof cause?.expectedValues === 'string') {
        return new SyntaxError('debug.invalidProperty', {cause: {propertyName, expectedType: cause.expectedValues}});
    }
    // A required property left empty fails without expected values, so it is shown as missing
    if (error instanceof SyntaxError && error.message === 'debug.missingValue') {
        return new SyntaxError('debug.missingProperty', {cause: {propertyName}});
    }
    // Text that is not valid JSON, given for an object or array property, fails in JSON.parse without expected values
    if (error instanceof SyntaxError) {
        return new SyntaxError('debug.invalidProperty', {cause: {propertyName, expectedType: 'JSON'}});
    }
    return error instanceof Error ? error : new Error(String(error));
}

/**
 * Validates if the ReportAction JSON that the user provided is of the expected type
 */
function validateReportActionJSON(json: string) {
    const parsedJSON = parseJSON(json);
    // Anything other than an object has none of the required properties, so it fails the check below
    const parsedReportAction: Record<string, unknown> = isRecord(parsedJSON) ? parsedJSON : {};
    for (const key of REPORT_ACTION_REQUIRED_PROPERTIES) {
        if (parsedReportAction[key] !== undefined) {
            continue;
        }

        throw new SyntaxError('debug.missingProperty', {
            cause: {propertyName: key},
        });
    }
    for (const [key, val] of Object.entries(parsedReportAction)) {
        // A property that ReportAction does not have is not checked, as before
        if (!isReportActionKey(key)) {
            continue;
        }
        try {
            const isEmpty = typeof val === 'string' && isEmptyValue(val);
            if (!isEmpty && REPORT_ACTION_NUMBER_PROPERTIES.includes(key) && typeof val !== 'number') {
                throw new NumberError();
            }
            validateReportActionDraftProperty(key, onyxDataToString(val));
        } catch (e) {
            throw getInvalidPropertyError(key, e);
        }
    }
}

function validateTransactionViolationJSON(json: string) {
    const parsedJSON = parseJSON(json);
    if (isTransactionViolation(parsedJSON)) {
        return parsedJSON;
    }

    // Reuse the form's field errors. A value like the string "true" can pass those text checks but still fail the guard.
    const parsedTransactionViolation: Record<string, unknown> = isRecord(parsedJSON) ? parsedJSON : {};
    for (const key of TRANSACTION_VIOLATION_REQUIRED_PROPERTIES) {
        if (parsedTransactionViolation[key] !== undefined) {
            continue;
        }

        throw new SyntaxError('debug.missingProperty', {
            cause: {propertyName: key},
        });
    }
    for (const [key, val] of Object.entries(parsedTransactionViolation)) {
        // A property that TransactionViolation does not have is not checked, as before
        if (!isTransactionViolationKey(key)) {
            continue;
        }
        try {
            validateTransactionViolationDraftProperty(key, onyxDataToString(val));
        } catch (e) {
            throw getInvalidPropertyError(key, e);
        }
    }
    throw new SyntaxError('debug.invalidValue', {cause: {expectedValues: 'TransactionViolation'}});
}

/**
 * Gets the reason for showing LHN row
 */
function getReasonForShowingRowInLHN({
    report,
    chatReport,
    doesReportHaveViolations,
    hasRBR = false,
    isReportArchived,
    isInFocusMode = false,
    isDefaultRoomsBetaEnabled = false,
    draftComment,
    currentUserLogin,
    currentUserAccountID,
    conciergeReportID,
    hasGuidesEmails,
    derivedIsEmptyReport,
    transactionViolations,
    pendingExpenseActionMetadata,
    isOffline,
}: {
    report: OnyxEntry<Report>;
    chatReport: OnyxEntry<Report>;
    doesReportHaveViolations: boolean;
    hasRBR?: boolean;
    isReportArchived: boolean | undefined;
    isInFocusMode?: boolean;
    isDefaultRoomsBetaEnabled?: boolean;
    draftComment: string | undefined;
    currentUserLogin?: string;
    currentUserAccountID: number;
    hasGuidesEmails: boolean;
    conciergeReportID: string | undefined;
    derivedIsEmptyReport: boolean | undefined;
    transactionViolations?: OnyxCollection<TransactionViolation[]>;
    pendingExpenseActionMetadata: OnyxEntry<ReportMetadata>;
    isOffline: boolean;
}): TranslationPaths | null {
    if (!report) {
        return null;
    }

    const reason = reasonForReportToBeInOptionList({
        report,
        chatReport,
        // We can't pass report.reportID because it will cause reason to always be isFocused
        currentReportId: '-1',
        isInFocusMode,
        isDefaultRoomsBetaEnabled,
        excludeEmptyChats: true,
        doesReportHaveViolations,
        includeSelfDM: true,
        isReportArchived,
        hasDraftComment: !!draftComment,
        currentUserLogin,
        currentUserAccountID,
        conciergeReportID,
        derivedIsEmptyReport,
        hasGuidesEmails,
        transactionViolations,
        pendingExpenseActionMetadata,
        isOffline,
    });

    if (!([CONST.REPORT_IN_LHN_REASONS.HAS_ADD_WORKSPACE_ROOM_ERRORS, CONST.REPORT_IN_LHN_REASONS.HAS_IOU_VIOLATIONS] as Array<typeof reason>).includes(reason) && hasRBR) {
        return `debug.reasonVisibleInLHN.hasRBR`;
    }

    // When there's no specific reason, we default to isFocused if the report is only showing because we're viewing it
    // Otherwise we return hasRBR if the report has errors other that failed receipt
    if (reason === null || reason === CONST.REPORT_IN_LHN_REASONS.DEFAULT) {
        return 'debug.reasonVisibleInLHN.isFocused';
    }

    return `debug.reasonVisibleInLHN.${reason}`;
}

type GBRReasonAndReportAction = {
    reason: TranslationPaths;
    reportAction: OnyxEntry<ReportAction>;
};

/**
 * Gets the reason and report action that is causing the GBR to show up in LHN row
 */
function getReasonAndReportActionForGBRInLHNRow(
    report: OnyxEntry<Report>,
    currentUserLogin: string,
    currentUserAccountID: number,
    reportMetadata: OnyxEntry<ReportMetadata>,
    isReportArchived = false,
    transactionViolations?: OnyxCollection<TransactionViolation[]>,
): GBRReasonAndReportAction | null {
    if (!report) {
        return null;
    }

    const {reason, reportAction} =
        getReasonAndReportActionThatRequiresAttention({optionOrReport: report, currentUserLogin, currentUserAccountID, transactionViolations, isReportArchived, reportMetadata}) ?? {};

    if (reason) {
        return {reason: `debug.reasonGBR.${reason}`, reportAction};
    }

    return null;
}

type RBRReasonAndReportAction = {
    reason: TranslationPaths;
    reportAction: OnyxEntry<ReportAction>;
};

/**
 * Gets the report action that is causing the RBR to show up in LHN
 */
type GetReasonAndReportActionForRBRInLHNRowParams = {
    report: Report;
    policy: OnyxEntry<Policy>;
    chatReport: OnyxEntry<Report>;
    reportActions: OnyxEntry<ReportActions>;
    transactions: OnyxCollection<Transaction>;
    transactionViolations: OnyxCollection<TransactionViolation[]>;
    hasViolations: boolean;
    reportErrors: Errors;
    isOffline: boolean;
    currentUserAccountID: number;
    isArchivedReport?: boolean;
};

function getReasonAndReportActionForRBRInLHNRow({
    report,
    policy,
    chatReport,
    reportActions,
    transactions,
    transactionViolations,
    hasViolations,
    reportErrors,
    isOffline,
    currentUserAccountID,
    isArchivedReport = false,
}: GetReasonAndReportActionForRBRInLHNRowParams): RBRReasonAndReportAction | null {
    const {reason, reportAction} =
        SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
            report,
            policy,
            chatReport,
            reportActions,
            hasViolations,
            reportErrors,
            transactions,
            isOffline,
            currentUserAccountID,
            transactionViolations,
            isReportArchived: isArchivedReport,
        }) ?? {};

    if (reason) {
        return {reason: `debug.reasonRBR.${reason}`, reportAction};
    }

    return null;
}

function getTransactionID(report: OnyxEntry<Report>, reportActions: OnyxEntry<ReportActions>) {
    const transactionID = TransactionUtilsGetTransactionID(report);

    return Number(transactionID) > 0
        ? transactionID
        : Object.values(reportActions ?? {})
              .map((reportAction) => getLinkedTransactionID(reportAction))
              .find(Boolean);
}

/**
 * Returns the value a Debug selector reads from its route param, or undefined when there is no text value.
 * A URL that repeats the param name gives an array: its first value is used, because `appendParam` rewrites the first match when a picker returns its value.
 */
function getFieldValueFromRouteParams(routeParams: unknown, name: string): string | undefined {
    if (!isRecord(routeParams)) {
        return undefined;
    }
    const paramValue = routeParams[name];
    const fieldValue: unknown = Array.isArray(paramValue) ? paramValue.at(0) : paramValue;
    return typeof fieldValue === 'string' ? fieldValue : undefined;
}

const DebugUtils = {
    stringifyJSON,
    onyxDataToDraftData,
    onyxDataToString,
    stringToOnyxData,
    compareStringWithOnyxData,
    getNumberOfLinesFromString,
    isOnyxDataType,
    getValidationErrorMessage,
    validateNumber,
    validateBoolean,
    validateDate,
    validateConstantEnum,
    validateArray,
    validateStringRecord,
    validateObject,
    validateString,
    validateReportDraftProperty,
    validateReportActionDraftProperty,
    validateTransactionDraftProperty,
    isTransactionViolation,
    validateTransactionViolationDraftProperty,
    validateReportActionJSON,
    validateTransactionViolationJSON,
    getReasonForShowingRowInLHN,
    getReasonAndReportActionForGBRInLHNRow,
    getReasonAndReportActionForRBRInLHNRow,
    getTransactionID,
    getFieldValueFromRouteParams,
    REPORT_ACTION_REQUIRED_PROPERTIES,
    REPORT_REQUIRED_PROPERTIES,
    TRANSACTION_REQUIRED_PROPERTIES,
};

export type {ObjectType};

export default DebugUtils;
