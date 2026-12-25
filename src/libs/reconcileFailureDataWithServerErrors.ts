/**
 * Reconciles failureData against the server's response, since the response is applied before failureData and failureData would otherwise overwrite it.
 * For expense creation, the server rejection message shows without duplicating generic errors or losing receipt retry metadata.
 * For member removal, the members the server already settled keep the server's state instead of being rolled back.
 */
import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxKey, OnyxUpdate} from 'react-native-onyx';

import {WRITE_COMMANDS} from './API/types';
import {getLatestStringErrorMessage, isReceiptError} from './ErrorUtils';
import {isRecord} from './ObjectUtils';

const EXPENSE_CREATION_COMMANDS = new Set<string>([WRITE_COMMANDS.REQUEST_MONEY, WRITE_COMMANDS.TRACK_EXPENSE]);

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

/**
 * A removal can fail after some members were removed, and the server then returns which members were removed (null) and why the others weren't.
 * Rolling those members back would bring removed members back and replace the server's reason with a generic error.
 */
function reconcileMemberRemovalFailureData<TKey extends OnyxKey>(failureData: Array<OnyxUpdate<TKey>>, responseOnyxData: Array<OnyxUpdate<TKey>>): Array<OnyxUpdate<TKey>> {
    const settledEmailsByKey = new Map<string, Set<string>>();
    for (const update of responseOnyxData) {
        const value: unknown = update.value;
        if (isRecord(value) && isRecord(value.employeeList)) {
            settledEmailsByKey.set(update.key, new Set(Object.keys(value.employeeList)));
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
): Array<OnyxUpdate<TKey>> {
    if (!command || !responseOnyxData?.length) {
        return failureData;
    }

    if (command === WRITE_COMMANDS.DELETE_MEMBERS_FROM_WORKSPACE) {
        return reconcileMemberRemovalFailureData(failureData, responseOnyxData);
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
