import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AnyOnyxData, AnyOnyxUpdate} from '@src/types/onyx/Request';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import Onyx from 'react-native-onyx';

import deepReplaceKeysAndValues from './deepReplaceKeysAndValues';
import {filterObject, isRecord} from './ObjectUtils';
import {getRevertValues} from './TransactionUtils/getTransactionRevertValues';

/**
 * In-memory record of the optimistic reports the server answered with a preexisting report. The server only knows the preexisting
 * ID from the moment it answers, while local data keeps the optimistic ID until the request queue drains and everything stored under
 * it moves at once. So there are two records: one for what is sent to the server and one for what is written to Onyx.
 */
const answeredReportIDs = new Map<string, string>();
const movedReportIDs = new Map<string, string>();

/** Call when the server's answer arrives, so writes built from then on are sent with the preexisting ID. */
function registerPreexistingReportID(optimisticReportID: string, preexistingReportID: string) {
    answeredReportIDs.set(optimisticReportID, preexistingReportID);
}

/** Call when the data stored under the optimistic ID moves, so later writes don't bring the optimistic report back. */
function registerMovedReportID(optimisticReportID: string, preexistingReportID: string) {
    registerPreexistingReportID(optimisticReportID, preexistingReportID);
    movedReportIDs.set(optimisticReportID, preexistingReportID);
}

/** Returns the report the server knows, which differs from the given ID only for an optimistic report the server has answered. */
function getAnsweredReportID(reportID: string): string {
    return answeredReportIDs.get(reportID) ?? reportID;
}

/** Returns the report that now holds the data, which differs from the given ID only for an optimistic report whose data moved. */
function getMovedReportID(reportID: string | undefined): string | undefined {
    return reportID ? (movedReportIDs.get(reportID) ?? reportID) : reportID;
}

/** This also covers text the user typed, because the server never has the optimistic report and a link to it would open nothing. */
function replaceReportIDs(target: Record<string, unknown>, reportIDs: ReadonlyMap<string, string>): Record<string, unknown> {
    if (reportIDs.size === 0) {
        return target;
    }
    let result = target;
    // The data can be a whole account, and searching its text is much faster than copying it for every ID
    const text = JSON.stringify(target);
    for (const [optimisticReportID, preexistingReportID] of reportIDs) {
        if (!text.includes(optimisticReportID)) {
            continue;
        }
        result = deepReplaceKeysAndValues(result, optimisticReportID, preexistingReportID) ?? result;
    }
    return result;
}

function replaceReportIDsInRequestData(data: Record<string, unknown>): Record<string, unknown> {
    return replaceReportIDs(data, answeredReportIDs);
}

function replaceReportIDsInUpdate(update: AnyOnyxUpdate, reportIDs: ReadonlyMap<string, string>): AnyOnyxUpdate {
    const oldKey: unknown = update.key;
    const oldValue: unknown = update.value;
    // This can be the rollback of a rejected request, which must never remove the preexisting report
    if (oldValue === null || oldValue === undefined) {
        return update;
    }
    const {key, value} = replaceReportIDs({key: oldKey, value: oldValue}, reportIDs);
    // The preexisting report has data of its own, which a SET would remove
    const onyxMethod = key !== oldKey && update.onyxMethod === Onyx.METHOD.SET ? Onyx.METHOD.MERGE : update.onyxMethod;
    return {...update, onyxMethod, key, value};
}

/** A removal in successData is a deletion the server confirmed, so it has to reach the report that holds the data now. */
function replaceMovedReportIDsInRemovals(updates: AnyOnyxUpdate[] | undefined): AnyOnyxUpdate[] | undefined {
    return updates?.map((update) => {
        const oldKey: unknown = update.key;
        const value: unknown = update.value;
        return value === null ? {...update, key: replaceReportIDs({key: oldKey}, movedReportIDs).key} : update;
    });
}

function isUpdateOfReports(update: AnyOnyxUpdate, collectionKey: string, reportIDs: Pick<ReadonlySet<string>, 'has'>): boolean {
    const key = String(update.key);
    return key.startsWith(collectionKey) && reportIDs.has(key.slice(collectionKey.length));
}

/** Returns the moved reports that a write still creates, because it was built before they moved. */
function getCreatedReportIDs(updates: AnyOnyxUpdate[]): Set<string> {
    const createdReportIDs = new Set<string>();
    for (const update of updates) {
        const value: unknown = update.value;
        if (!isRecord(value) || !isUpdateOfReports(update, ONYXKEYS.COLLECTION.REPORT, movedReportIDs)) {
            continue;
        }
        const isPendingCreation = isRecord(value.pendingFields) && value.pendingFields.createChat === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;
        if (update.onyxMethod === Onyx.METHOD.SET || isPendingCreation) {
            createdReportIDs.add(String(update.key).slice(ONYXKEYS.COLLECTION.REPORT.length));
        }
    }
    return createdReportIDs;
}

/** Whether the update marks a moved report as new, or as loaded because a new report has no messages to fetch. */
function isStateOfNewReport(update: AnyOnyxUpdate, createdReportIDs: ReadonlySet<string>): boolean {
    const value: unknown = update.value;
    return (
        isUpdateOfReports(update, ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE, createdReportIDs) ||
        (isUpdateOfReports(update, ONYXKEYS.COLLECTION.REPORT_METADATA, movedReportIDs) && isRecord(value) && value.isOptimisticReport === true)
    );
}

/** The preexisting report has its own created message, so the one of a write that also creates the optimistic report is left out. */
function getCreatedActionIDsOfMovedReports(updates: AnyOnyxUpdate[]): string[] {
    return updates
        .filter((update) => isUpdateOfReports(update, ONYXKEYS.COLLECTION.REPORT_ACTIONS, movedReportIDs))
        .flatMap((update) => {
            const value: unknown = update.value;
            return isRecord(value) ? Object.entries(value) : [];
        })
        .filter(([, action]) => isRecord(action) && action.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED)
        .map(([reportActionID]) => reportActionID);
}

/** A rollback that saves a copy of a moved report undoes only what the write changed, because the preexisting report has data of its own. */
function replaceReportCopiesWithRevertValues(failureData: AnyOnyxUpdate[] | undefined, optimisticData: AnyOnyxUpdate[]): AnyOnyxUpdate[] | undefined {
    return failureData?.flatMap((update) => {
        const reportCopy: unknown = update.value;
        // Every copy has the report ID in it, and rollbacks without one only contain what they have to undo
        if (!isRecord(reportCopy) || !reportCopy.reportID || !isUpdateOfReports(update, ONYXKEYS.COLLECTION.REPORT, movedReportIDs)) {
            return update;
        }
        return optimisticData
            .filter(({key}) => key === update.key)
            .map(({value}): unknown => value)
            .filter(isRecord)
            .map((writtenValue) => (update.onyxMethod === Onyx.METHOD.SET ? writtenValue : filterObject(writtenValue, (key) => key in reportCopy)))
            .map((writtenValue) => ({...update, onyxMethod: Onyx.METHOD.MERGE, value: getRevertValues(reportCopy, writtenValue, false)}))
            .filter(({value}) => !isEmptyObject(value));
    });
}

function replaceMovedReportIDsInOnyxData<TOnyxData extends AnyOnyxData>(onyxData: TOnyxData): TOnyxData {
    if (movedReportIDs.size === 0) {
        return onyxData;
    }
    const createdReportIDs = getCreatedReportIDs(onyxData.optimisticData ?? []);
    const createdActionIDs = getCreatedActionIDsOfMovedReports(onyxData.optimisticData ?? []);
    // The messages of the preexisting report are only removed once the server confirms the deletion, so a rejected one has none to bring back
    const removedActions = onyxData.optimisticData?.filter((update) => update.value === null && isUpdateOfReports(update, ONYXKEYS.COLLECTION.REPORT_ACTIONS, movedReportIDs)) ?? [];
    const failureData = onyxData.failureData?.filter((update) => !removedActions.some(({key}) => key === update.key));
    const replaceInUpdates = (updates: AnyOnyxUpdate[] | undefined) =>
        updates?.flatMap((update) => {
            const value: unknown = update.value;
            // The details and errors of a new report would replace the ones of the preexisting report
            if (isUpdateOfReports(update, ONYXKEYS.COLLECTION.REPORT, createdReportIDs)) {
                return [];
            }
            if (!isRecord(value) || !isUpdateOfReports(update, ONYXKEYS.COLLECTION.REPORT_ACTIONS, movedReportIDs)) {
                return replaceReportIDsInUpdate(update, movedReportIDs);
            }
            const actions = filterObject(value, (reportActionID) => !createdActionIDs.includes(reportActionID));
            // Saving an empty list would make the messages of the preexisting report look loaded
            return isEmptyObject(actions) ? [] : replaceReportIDsInUpdate({...update, value: actions}, movedReportIDs);
        });
    return {
        ...onyxData,
        optimisticData: replaceInUpdates(onyxData.optimisticData?.filter((update) => !isStateOfNewReport(update, createdReportIDs))),
        successData: replaceInUpdates(replaceMovedReportIDsInRemovals([...removedActions, ...(onyxData.successData ?? [])])),
        failureData: replaceInUpdates(replaceReportCopiesWithRevertValues(failureData, onyxData.optimisticData ?? [])),
        finallyData: replaceInUpdates(onyxData.finallyData),
        queueFlushedData: replaceInUpdates(onyxData.queueFlushedData),
    };
}

/** Returns the optimistic report IDs the updates replace, with the preexisting ID of each. */
function getPreexistingReportIDsFromUpdates(updates: AnyOnyxUpdate[]): Map<string, string> {
    const reportIDs = new Map<string, string>();
    for (const update of updates) {
        const key: unknown = update.key;
        const value: unknown = update.value;
        if (typeof key !== 'string' || !key.startsWith(ONYXKEYS.COLLECTION.REPORT) || !isRecord(value)) {
            continue;
        }
        const optimisticReportID = key.slice(ONYXKEYS.COLLECTION.REPORT.length);
        const {preexistingReportID} = value;
        // A request already sent with the preexisting ID is answered with that same ID
        if (typeof preexistingReportID !== 'string' || !preexistingReportID || optimisticReportID === preexistingReportID) {
            continue;
        }
        reportIDs.set(optimisticReportID, preexistingReportID);
    }
    return reportIDs;
}

export {
    getAnsweredReportID,
    getMovedReportID,
    getPreexistingReportIDsFromUpdates,
    isUpdateOfReports,
    registerMovedReportID,
    registerPreexistingReportID,
    replaceMovedReportIDsInOnyxData,
    replaceReportIDsInRequestData,
    replaceReportIDsInUpdate,
};
