/**
 * Searches for the failed exports of a workspace, and gives the reports that an admin can export again or ignore while the accounting connection works.
 */
import type {SearchQueryJSON} from '@components/Search/types';

import type {LiveExportFailure} from '@libs/actions/Report';
import {search} from '@libs/actions/Search';
import {canRetryFailedExport, getFailedExportReports, getFailedExportsQueryJSON, getWorkingConnectionName} from '@libs/FailedExportRetryUtils';
import type {FailedExportReport} from '@libs/FailedExportRetryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ConnectionName} from '@src/types/onyx/Policy';

import {useFocusEffect} from '@react-navigation/native';
import {useCallback} from 'react';

import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import useOnyxState from './useOnyxState';
import useShowSearchSnapshots from './useShowSearchSnapshots';

type FailedExportToRetry = FailedExportReport & LiveExportFailure;

type FailedExportsToRetry = {
    /** The accounting connection, when it works now */
    connectionName: ConnectionName | undefined;

    /** The name of the integration to show, for example "QuickBooks Online" */
    integrationName: string | undefined;

    /** The reports that an admin can export again or ignore, newest failure first */
    reports: FailedExportToRetry[];

    /** The number of reports with a failed export, including the reports of the pages that are not loaded */
    count: number;

    /** The hash of the Search snapshot that holds the reports */
    hash: number | undefined;

    /** Whether the server has more pages of reports */
    hasMoreResults: boolean;

    /** True while the device can search and no Search request has finished yet */
    isAwaitingFirstResult: boolean;

    /** Whether a Search request finished, in this visit or in an earlier one. Until then, an empty `reports` is not the real answer. */
    hasResolved: boolean;

    /** Whether the last Search request failed */
    hasSearchErrors: boolean;

    /** Loads the first page again */
    refresh: () => void;

    /** Loads the next page */
    showMore: () => void;
};

/** Requests one page of the failed exports. Every request calculates totals, because a first-page request without totals clears `reportCount`. */
function searchFailedExports(queryJSON: SearchQueryJSON, offset: number) {
    search({queryJSON, searchKey: undefined, offset, shouldCalculateTotals: true, isLoading: false});
}

function useFailedExportsToRetry(policyID: string): FailedExportsToRetry {
    const {isOffline} = useNetwork();
    const [connectionName] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: getWorkingConnectionName});

    const queryJSON = getFailedExportsQueryJSON(policyID);
    const hash = queryJSON?.hash;
    const [searchResults] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`);
    useShowSearchSnapshots(hash === undefined ? undefined : [hash]);

    const canSearch = !isOffline && !!connectionName;

    // The effect runs again when the device reconnects, therefore it also searches on reconnect.
    useFocusEffect(
        useCallback(() => {
            const failedExportsQueryJSON = getFailedExportsQueryJSON(policyID);
            if (!canSearch || !failedExportsQueryJSON) {
                return;
            }
            searchFailedExports(failedExportsQueryJSON, 0);
        }, [canSearch, policyID]),
    );

    const snapshotData = searchResults?.data;
    const candidateReports = connectionName ? getFailedExportReports(snapshotData) : [];

    // The selector reads only the reports in the list, therefore a write to another report does not run it.
    const liveReportStates = useOnyxState(
        (state) => {
            const unavailableReportIDs: string[] = [];
            const liveExportFailureByReportID: Record<string, LiveExportFailure> = {};
            for (const {reportID, snapshotReport} of candidateReports) {
                const liveReport = state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
                if (!canRetryFailedExport(liveReport, state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`], snapshotReport)) {
                    unavailableReportIDs.push(reportID);
                    continue;
                }
                liveExportFailureByReportID[reportID] = {
                    hasExportError: liveReport?.hasExportError,
                    exportErrorFields: liveReport?.errorFields?.export,
                    liveExportFailedTime: state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`]?.exportFailedTime,
                };
            }
            return {unavailableReportIDs, liveExportFailureByReportID};
        },
        {shouldUseLiveData: true},
    );
    const unavailableReportIDSet = new Set(liveReportStates.unavailableReportIDs);
    const reports = candidateReports
        .filter(({reportID}) => !unavailableReportIDSet.has(reportID))
        .map((report) => ({
            ...report,
            hasExportError: liveReportStates.liveExportFailureByReportID[report.reportID]?.hasExportError,
            exportErrorFields: liveReportStates.liveExportFailureByReportID[report.reportID]?.exportErrorFields,
            liveExportFailedTime: liveReportStates.liveExportFailureByReportID[report.reportID]?.liveExportFailedTime,
        }));

    const hasMoreResults = !!connectionName && !!searchResults?.search?.hasMoreResults;
    // The server counts every page. When all pages are loaded, the list holds the changes of this device too.
    const count = hasMoreResults ? Math.max(searchResults?.search?.reportCount ?? 0, reports.length) : reports.length;

    const hasSearchErrors = !!connectionName && Object.keys(searchResults?.errors ?? {}).length > 0;
    const hasResolved = searchResults?.search?.state === CONST.SEARCH.SNAPSHOT_STATE.LOADED || !!snapshotData;
    const isAwaitingFirstResult = !!queryJSON && canSearch && !hasResolved && !hasSearchErrors;

    const refresh = () => {
        if (!canSearch || !queryJSON) {
            return;
        }
        searchFailedExports(queryJSON, 0);
    };

    const showMore = () => {
        if (!canSearch || !queryJSON || !hasMoreResults || searchResults?.search?.isLoading) {
            return;
        }
        const offset = searchResults?.search?.offset ?? 0;
        // A failed request leaves its offset in the snapshot. Therefore the next request asks for that page again.
        searchFailedExports(queryJSON, hasSearchErrors ? offset : offset + CONST.SEARCH.RESULTS_PAGE_SIZE);
    };

    return {
        connectionName,
        integrationName: connectionName ? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName] : undefined,
        reports,
        count,
        hash,
        hasMoreResults,
        isAwaitingFirstResult,
        hasResolved,
        hasSearchErrors,
        refresh,
        showMore,
    };
}

export default useFailedExportsToRetry;
