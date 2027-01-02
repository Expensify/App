/**
 * Reconciles failureData against the server's response, since the response is applied before failureData and failureData would otherwise overwrite it.
 * For expense creation and edits, the server rejection message shows without duplicating generic errors or losing receipt retry metadata.
 * For member removal, the members the server already settled keep the server's state instead of being rolled back.
 */
import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxKey, OnyxUpdate} from 'react-native-onyx';

import {WRITE_COMMANDS} from './API/types';
import {getLatestStringErrorMessage, isReceiptError} from './ErrorUtils';
import {isRecord} from './ObjectUtils';

const EXPENSE_CREATION_COMMANDS = new Set<string>([
    WRITE_COMMANDS.REQUEST_MONEY,
    WRITE_COMMANDS.TRACK_EXPENSE,
    WRITE_COMMANDS.SPLIT_BILL,
    WRITE_COMMANDS.SPLIT_BILL_AND_OPEN_REPORT,
    WRITE_COMMANDS.START_SPLIT_BILL,
]);

const EXPENSE_EDIT_COMMANDS = new Set<string>([
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_ATTENDEES,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DATE,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_REIMBURSABLE,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_BILLABLE,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_MERCHANT,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_TAG,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_TAX_AMOUNT,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_TAX_RATE,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE_RATE,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_CATEGORY,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DESCRIPTION,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_AMOUNT_AND_CURRENCY,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_VENDOR,
]);

function reconcileErrorsField(record: Record<string, unknown>, serverError: string): Record<string, unknown> {
    if (!isRecord(record.errors)) {
        return record;
    }

    const updatedErrors: Record<string, unknown> = {};
    for (const [errorKey, errorValue] of Object.entries(record.errors)) {
        if (isReceiptError(errorValue)) {
            updatedErrors[errorKey] = {...errorValue, message: serverError};
        } else if (typeof errorValue !== 'string') {
            updatedErrors[errorKey] = errorValue;
        }
    }

    if (Object.keys(updatedErrors).length > 0) {
        return {...record, errors: updatedErrors};
    }

    const rest = {...record};
    delete rest.errors;
    return rest;
}

function replaceVendorCreationErrorsWithServerMessage<TKey extends OnyxKey>(failureData: Array<OnyxUpdate<TKey>>, serverMessage: string): Array<OnyxUpdate<TKey>> {
    return failureData.map((update) => {
        const value: unknown = update.value;
        if (!isRecord(value)) {
            return update;
        }

        if (update.key.startsWith(ONYXKEYS.COLLECTION.POLICY_VENDORS)) {
            const nextVendors = Object.fromEntries(
                Object.entries(value).map(([vendorID, vendor]) => {
                    if (!isRecord(vendor) || !isRecord(vendor.errors)) {
                        return [vendorID, vendor];
                    }
                    return [vendorID, {...vendor, errors: Object.fromEntries(Object.keys(vendor.errors).map((errorKey) => [errorKey, serverMessage]))}];
                }),
            );
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Only the error messages on failed vendor rows change, so the policyVendors update shape stays intact.
            return {...update, value: nextVendors} as OnyxUpdate<TKey>;
        }

        if (update.key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION) && isRecord(value.errorFields) && isRecord(value.errorFields.vendor)) {
            const nextVendorErrors = Object.fromEntries(Object.keys(value.errorFields.vendor).map((errorKey) => [errorKey, serverMessage]));
            const nextValue = {
                ...value,
                errorFields: {
                    ...value.errorFields,
                    vendor: nextVendorErrors,
                },
            };
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Only errorFields.vendor changes, so the transaction update shape stays intact.
            return {...update, value: nextValue} as OnyxUpdate<TKey>;
        }

        return update;
    });
}

function replaceEditActionErrorsWithServerError<TKey extends OnyxKey>(failureData: Array<OnyxUpdate<TKey>>, responseOnyxData: Array<OnyxUpdate<TKey>>): Array<OnyxUpdate<TKey>> {
    const serverError = responseOnyxData
        .map((update) => {
            const value: unknown = update.value;
            return update.key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION) && isRecord(value) ? getLatestStringErrorMessage(value.errors) : undefined;
        })
        .find((error) => !!error);
    if (!serverError) {
        return failureData;
    }

    return failureData.map((update) => {
        const value: unknown = update.value;
        if (!update.key.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS) || !isRecord(value)) {
            return update;
        }

        const nextActions = Object.fromEntries(
            Object.entries(value).map(([actionID, action]) => {
                if (!isRecord(action) || !isRecord(action.errors)) {
                    return [actionID, action];
                }
                return [actionID, {...action, errors: Object.fromEntries(Object.keys(action.errors).map((errorKey) => [errorKey, serverError]))}];
            }),
        );
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Only the errors of matching actions change, so the reportActions update shape stays intact.
        return {...update, value: nextActions} as OnyxUpdate<TKey>;
    });
}

/**
 * A removal can fail after some members were removed, and the server then returns which members were removed (null) and why the others weren't.
 * Rolling those members back would bring removed members back and replace the server's reason with a generic error.
 */
function reconcileMemberRemovalFailureData<TKey extends OnyxKey>(failureData: Array<OnyxUpdate<TKey>>, responseOnyxData: Array<OnyxUpdate<TKey>>): Array<OnyxUpdate<TKey>> {
    const settledEmailsByKey = new Map<string, Set<string>>();
    for (const update of responseOnyxData) {
        const value: unknown = update.value;
        if (isRecord(value) && isRecord(value.employeeList)) {
            const settledEmails = settledEmailsByKey.get(update.key) ?? new Set<string>();
            for (const email of Object.keys(value.employeeList)) {
                settledEmails.add(email);
            }
            settledEmailsByKey.set(update.key, settledEmails);
        }
    }

    if (settledEmailsByKey.size === 0) {
        return failureData;
    }

    return failureData.map((update) => {
        const settledEmails = settledEmailsByKey.get(update.key);
        const value: unknown = update.value;
        if (!settledEmails || !isRecord(value) || !isRecord(value.employeeList)) {
            return update;
        }
        const employeeList = Object.fromEntries(Object.entries(value.employeeList).filter(([email]) => !settledEmails.has(email)));
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Reconciling only removes employeeList entries while keeping the policy update shape intact.
        return {...update, value: {...value, employeeList}} as OnyxUpdate<TKey>;
    });
}

function reconcileFailureDataWithServerErrors<TKey extends OnyxKey>(
    command: string | undefined,
    failureData: Array<OnyxUpdate<TKey>>,
    responseOnyxData: Array<OnyxUpdate<TKey>> | undefined,
    responseMessage?: string,
): Array<OnyxUpdate<TKey>> {
    if (!command) {
        return failureData;
    }

    if (command === WRITE_COMMANDS.CREATE_POLICY_VENDOR) {
        const trimmedMessage = responseMessage?.trim();
        return trimmedMessage ? replaceVendorCreationErrorsWithServerMessage(failureData, trimmedMessage) : failureData;
    }

    if (!responseOnyxData?.length) {
        return failureData;
    }

    if (command === WRITE_COMMANDS.DELETE_MEMBERS_FROM_WORKSPACE) {
        return reconcileMemberRemovalFailureData(failureData, responseOnyxData);
    }

    if (EXPENSE_EDIT_COMMANDS.has(command)) {
        return replaceEditActionErrorsWithServerError(failureData, responseOnyxData);
    }

    if (!EXPENSE_CREATION_COMMANDS.has(command)) {
        return failureData;
    }

    const transactionErrors = new Map<string, string>();
    const reportActionErrors = new Map<string, Map<string, string>>();

    for (const update of responseOnyxData) {
        const value: unknown = update.value;
        if (!isRecord(value)) {
            continue;
        }

        if (update.key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION)) {
            const serverError = getLatestStringErrorMessage(value.errors);
            if (serverError) {
                transactionErrors.set(update.key, serverError);
            }
            continue;
        }

        if (update.key.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS)) {
            for (const [actionID, actionValue] of Object.entries(value)) {
                if (!isRecord(actionValue)) {
                    continue;
                }
                const serverError = getLatestStringErrorMessage(actionValue.errors);
                if (!serverError) {
                    continue;
                }
                let actionMap = reportActionErrors.get(update.key);
                if (!actionMap) {
                    actionMap = new Map<string, string>();
                    reportActionErrors.set(update.key, actionMap);
                }
                actionMap.set(actionID, serverError);
            }
        }
    }

    if (transactionErrors.size === 0 && reportActionErrors.size === 0) {
        return failureData;
    }

    const reconciledUpdates: Array<OnyxUpdate<TKey>> = [];

    for (const update of failureData) {
        const value: unknown = update.value;
        if (!isRecord(value)) {
            reconciledUpdates.push(update);
            continue;
        }

        const transactionServerError = transactionErrors.get(update.key);
        if (transactionServerError) {
            const nextValue = reconcileErrorsField(value, transactionServerError);
            if (Object.keys(nextValue).length > 0) {
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Reconciling only updates or removes the errors field while keeping the transaction update shape intact.
                reconciledUpdates.push({...update, value: nextValue} as OnyxUpdate<TKey>);
            }
            continue;
        }

        const actionServerErrors = reportActionErrors.get(update.key);
        if (actionServerErrors) {
            const nextActions: Record<string, unknown> = {};
            for (const [actionID, actionValue] of Object.entries(value)) {
                const actionServerError = actionServerErrors.get(actionID);
                if (!actionServerError || !isRecord(actionValue)) {
                    nextActions[actionID] = actionValue;
                    continue;
                }
                const nextActionValue = reconcileErrorsField(actionValue, actionServerError);
                if (Object.keys(nextActionValue).length > 0) {
                    nextActions[actionID] = nextActionValue;
                }
            }
            if (Object.keys(nextActions).length > 0) {
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Reconciling only updates or removes errors fields on matching actions while keeping the reportActions update shape intact.
                reconciledUpdates.push({...update, value: nextActions} as OnyxUpdate<TKey>);
            }
            continue;
        }

        reconciledUpdates.push(update);
    }

    return reconciledUpdates;
}

export default reconcileFailureDataWithServerErrors;
