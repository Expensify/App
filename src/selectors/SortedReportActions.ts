/**
 * Sorted actions, last action and one-transaction thread ID of each report, computed on demand for the
 * `useOnyxState` hooks in `@hooks/useSortedReportActionsData`. useOnyxState runs a selector per hook instance, so
 * the work is shared through module caches keyed on the objects it read: every Search consumer and every LHN row
 * reuses one sort per report actions object.
 */
import Log from '@libs/Log';
import {getCombinedReportActions, getOneTransactionThreadReportID, getSortedReportActions, withDEWRoutedActionsArray} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction, ReportActions, SortedReportActionsData} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

type ReportResult = {
    sortedReportActions: ReportAction[];
    transactionThreadReportID: string | undefined;
    lastAction: ReportAction | undefined;
};

type GetReportActions = (reportID: string) => OnyxEntry<ReportActions>;

type ReportCacheEntry = {
    report: OnyxEntry<Report>;
    chatReport: OnyxEntry<Report>;
    isOffline: boolean;
    transactionThreadReportActions: OnyxEntry<ReportActions>;
    ownSortedReportActions: ReportAction[];
    result: ReportResult;
};

type CollectionCacheEntry = {
    allReports: OnyxCollection<Report>;
    isOffline: boolean;
    data: SortedReportActionsData;
};

const EMPTY_SORTED_REPORT_ACTIONS_DATA: SortedReportActionsData = {sortedActions: {}, lastActions: {}, transactionThreadIDs: {}};

function sortOwnReportActions(actions: ReportActions): ReportAction[] {
    return getSortedReportActions(withDEWRoutedActionsArray(Object.values(actions)), true);
}

function combineWithTransactionThread(
    ownSortedReportActions: ReportAction[],
    report: OnyxEntry<Report>,
    transactionThreadReportID: string | undefined,
    transactionThreadReportActions: OnyxEntry<ReportActions>,
): ReportResult {
    let sortedReportActions = ownSortedReportActions;
    if (transactionThreadReportID) {
        const isSelfDM = report?.chatType === CONST.REPORT.CHAT_TYPE.SELF_DM;
        sortedReportActions = getCombinedReportActions(sortedReportActions, transactionThreadReportID, Object.values(transactionThreadReportActions ?? {}), isSelfDM);
    }

    return {
        sortedReportActions,
        transactionThreadReportID,
        lastAction: sortedReportActions.at(0),
    };
}

function getReportActionsFromCollection(allReportActions: OnyxCollection<ReportActions>): GetReportActions {
    return (reportID) => allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] ?? undefined;
}

/** Uncached compute of one report's result, which tests use as the reference for the cached build. */
function computeForReport(reportID: string, actions: ReportActions, allReportActions: OnyxCollection<ReportActions>, allReports: OnyxCollection<Report>, isOffline: boolean): ReportResult {
    const report = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    const chatReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${report?.chatReportID}`];
    const transactionThreadReportID = getOneTransactionThreadReportID(report, chatReport, actions, isOffline);
    const transactionThreadReportActions = transactionThreadReportID ? getReportActionsFromCollection(allReportActions)(transactionThreadReportID) : undefined;
    return combineWithTransactionThread(sortOwnReportActions(actions), report, transactionThreadReportID, transactionThreadReportActions);
}

// Keyed on the frozen actions object of each report, so an entry goes away with the actions it was computed from.
const reportCache = new WeakMap<ReportActions, ReportCacheEntry>();

/**
 * Same result as computeForReport, cached on the report's actions object. The sort only reruns when the report's
 * own actions change, and the previous result object is kept while the report, its chat report, its transaction
 * thread's actions and the offline state give the same output.
 */
function getReportResult(actions: ReportActions, report: OnyxEntry<Report>, chatReport: OnyxEntry<Report>, getReportActions: GetReportActions, isOffline: boolean): ReportResult {
    const cachedEntry = reportCache.get(actions);
    const cachedTransactionThreadReportID = cachedEntry?.result.transactionThreadReportID;
    if (
        cachedEntry &&
        cachedEntry.report === report &&
        cachedEntry.chatReport === chatReport &&
        cachedEntry.isOffline === isOffline &&
        cachedEntry.transactionThreadReportActions === (cachedTransactionThreadReportID ? getReportActions(cachedTransactionThreadReportID) : undefined)
    ) {
        return cachedEntry.result;
    }

    const transactionThreadReportID = getOneTransactionThreadReportID(report, chatReport, actions, isOffline);
    const transactionThreadReportActions = transactionThreadReportID ? getReportActions(transactionThreadReportID) : undefined;
    const ownSortedReportActions = cachedEntry?.ownSortedReportActions ?? sortOwnReportActions(actions);
    const canReuseResult =
        !!cachedEntry &&
        cachedTransactionThreadReportID === transactionThreadReportID &&
        cachedEntry.transactionThreadReportActions === transactionThreadReportActions &&
        // The combined list reads the report only to know whether it is a self DM
        (!transactionThreadReportID || cachedEntry.report?.chatType === report?.chatType);
    const result = canReuseResult ? cachedEntry.result : combineWithTransactionThread(ownSortedReportActions, report, transactionThreadReportID, transactionThreadReportActions);

    reportCache.set(actions, {report, chatReport, isOffline, transactionThreadReportActions, ownSortedReportActions, result});
    return result;
}

/** Same result as the collection walk gives for one report, for a consumer that only reads that report's keys. */
function getReportSortedActionsResult(
    actions: OnyxEntry<ReportActions>,
    report: OnyxEntry<Report>,
    chatReport: OnyxEntry<Report>,
    getReportActions: GetReportActions,
    isOffline: boolean,
): ReportResult | undefined {
    if (!actions) {
        return undefined;
    }
    return getReportResult(actions, report, chatReport, getReportActions, isOffline);
}

// Report count of each map this module returned, so a walk that finds no change doesn't list the previous keys to count them
const reportCounts = new WeakMap<SortedReportActionsData, number>([[EMPTY_SORTED_REPORT_ACTIONS_DATA, 0]]);

function getReportIDWithActions(allReportActions: NonNullable<OnyxCollection<ReportActions>>, key: string): string | undefined {
    if (!allReportActions[key]) {
        return undefined;
    }
    return key.replace(ONYXKEYS.COLLECTION.REPORT_ACTIONS, '') || undefined;
}

function buildSortedReportActionsData(
    allReportActions: NonNullable<OnyxCollection<ReportActions>>,
    allReports: OnyxCollection<Report>,
    isOffline: boolean,
    previousData: SortedReportActionsData,
): SortedReportActionsData {
    const getReportActions = getReportActionsFromCollection(allReportActions);
    const keys = Object.keys(allReportActions);
    let reportCount = 0;

    // A new map starts with the reports before keyIndex, which are unchanged, so it can take their entries as they were
    const startNewData = (keyIndex: number): SortedReportActionsData => {
        const newData: SortedReportActionsData = {sortedActions: {}, lastActions: {}, transactionThreadIDs: {}};
        for (let index = 0; index < keyIndex; index++) {
            const reportID = getReportIDWithActions(allReportActions, keys[index]);
            const sortedReportActions = reportID ? previousData.sortedActions[reportID] : undefined;
            if (!reportID || !sortedReportActions) {
                continue;
            }
            newData.sortedActions[reportID] = sortedReportActions;
            newData.transactionThreadIDs[reportID] = previousData.transactionThreadIDs[reportID];
            const lastAction = previousData.lastActions[reportID];
            if (lastAction) {
                newData.lastActions[reportID] = lastAction;
            }
        }
        return newData;
    };

    // Stays undefined until a report differs from previousData, so a write that changes no report allocates no map
    let data: SortedReportActionsData | undefined;
    // An index loop, since entries() would allocate a pair per report
    for (let keyIndex = 0; keyIndex < keys.length; keyIndex++) {
        const key = keys[keyIndex];
        const reportID = getReportIDWithActions(allReportActions, key);
        const actions = allReportActions[key];
        if (!reportID || !actions) {
            continue;
        }

        const report = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        const chatReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${report?.chatReportID}`];
        const result = getReportResult(actions, report, chatReport, getReportActions, isOffline);
        reportCount++;
        // transactionThreadIDs has a key for every report with actions, so it doubles as the previous list of reports
        if (
            !data &&
            (!(reportID in previousData.transactionThreadIDs) ||
                previousData.sortedActions[reportID] !== result.sortedReportActions ||
                previousData.transactionThreadIDs[reportID] !== result.transactionThreadReportID)
        ) {
            data = startNewData(keyIndex);
        }
        if (!data) {
            continue;
        }
        data.sortedActions[reportID] = result.sortedReportActions;
        data.transactionThreadIDs[reportID] = result.transactionThreadReportID;
        if (result.lastAction) {
            data.lastActions[reportID] = result.lastAction;
        }
    }

    if (!data) {
        // With no changed report, an equal count means no report was added or removed either
        const previousReportCount = reportCounts.get(previousData) ?? Object.keys(previousData.transactionThreadIDs).length;
        if (reportCount === previousReportCount) {
            return previousData;
        }
        // A report was removed and every other report is unchanged
        data = startNewData(keys.length);
    }
    reportCounts.set(data, reportCount);
    return data;
}

const collectionCache = new WeakMap<NonNullable<OnyxCollection<ReportActions>>, CollectionCacheEntry>();

// The last returned map, only so a walk that finds no changed report hands back the same reference and consumers
// that compare it by reference keep their cached work.
let latestData = EMPTY_SORTED_REPORT_ACTIONS_DATA;

/**
 * Sorted actions, last action and one-transaction thread ID of every report that has actions. Every mounted consumer
 * shares one walk per collection, a report is only recomputed when one of its inputs changed, and the previous
 * object is returned when no report changed.
 */
function getSortedReportActionsData(allReportActions: OnyxCollection<ReportActions>, allReports: OnyxCollection<Report>, isOffline: boolean): SortedReportActionsData {
    if (!allReportActions) {
        latestData = EMPTY_SORTED_REPORT_ACTIONS_DATA;
        return latestData;
    }

    const cachedEntry = collectionCache.get(allReportActions);
    if (cachedEntry && cachedEntry.allReports === allReports && cachedEntry.isOffline === isOffline) {
        return cachedEntry.data;
    }

    try {
        latestData = buildSortedReportActionsData(allReportActions, allReports, isOffline, latestData);
    } catch (error) {
        // The last good map is cached for these inputs, so other consumers don't run the same failing walk and the
        // next change walks again.
        Log.alert('[SortedReportActions] compute threw, keeping the previous sorted report actions', {error});
    }
    collectionCache.set(allReportActions, {allReports, isOffline, data: latestData});
    return latestData;
}

export {computeForReport, getReportSortedActionsResult, getSortedReportActionsData};
