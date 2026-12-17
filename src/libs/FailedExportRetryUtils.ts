/**
 * Finds the expense reports whose export to the accounting integration failed, so that an admin can export them again or ignore the failure.
 */
import type {SearchQueryJSON} from '@components/Search/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import FILTER_KEYS from '@src/types/form/SearchAdvancedFiltersForm';
import type {Policy, Report, ReportAction, ReportActions, SearchResults} from '@src/types/onyx';
import type {ConnectionLastSync, ConnectionName} from '@src/types/onyx/Policy';

import type {OnyxEntry, OnyxStateView} from 'react-native-onyx';

import {isAuthenticationError} from './actions/connections';
import {getValidConnectedIntegration} from './PolicyUtils';
import {canExportToIntegration} from './ReportSecondaryActionUtils';
import {canBeExported, hasExportError, isExportInProgress} from './ReportUtils';
import {isReportEntry} from './SearchKeyUtils';
import {buildQueryStringFromFilterFormValues, buildSearchQueryJSON} from './SearchQueryUtils';
import {findActionByCreated, getExportFailedDate, getExportFailedReason} from './SearchUIUtils';

type FailedExportReport = {
    reportID: string;

    /** The time of the latest failed export, in epoch microseconds */
    exportFailedTime: string;

    /** The UTC time of the latest failed export, in the database format */
    exportFailedDate: string;

    /** The text of the integration message that tells why the latest export failed, or an empty string */
    exportFailedReason: string;

    /** The report as the Search snapshot holds it */
    snapshotReport: Report;
};

/**
 * Returns the accounting connection of the policy when it works now, or undefined.
 */
function getWorkingConnectionName(policy: OnyxEntry<Policy>): ConnectionName | undefined {
    const connectionName = getValidConnectedIntegration(policy);
    if (!connectionName || isAuthenticationError(policy, connectionName)) {
        return undefined;
    }

    const connection = policy?.connections?.[connectionName];
    const lastSync: ConnectionLastSync | undefined = connection && 'lastSync' in connection ? connection.lastSync : undefined;
    if (lastSync?.isSuccessful === false) {
        return undefined;
    }
    return connectionName;
}

/**
 * Returns the Search query for the expense reports of the policy that have a current failed export, newest failure first.
 */
function getFailedExportsQueryJSON(policyID: string): SearchQueryJSON | undefined {
    const queryString = buildQueryStringFromFilterFormValues(
        {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            [FILTER_KEYS.POLICY_ID]: [policyID],
            [FILTER_KEYS.EXPORT_FAILED_NOT]: CONST.SEARCH.DATE_PRESETS.NEVER,
        },
        {sortBy: CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED, sortOrder: CONST.SEARCH.SORT_ORDER.DESC},
    );
    return buildSearchQueryJSON(queryString);
}

/**
 * Returns the reports of the Search snapshot that have a failed export, newest failure first.
 */
function getFailedExportReports(data: SearchResults['data'] | undefined): FailedExportReport[] {
    if (!data) {
        return [];
    }

    const failedExportReports: FailedExportReport[] = [];
    for (const key of Object.keys(data)) {
        if (!isReportEntry(key)) {
            continue;
        }
        const snapshotReport = data[key];
        const reportID = snapshotReport?.reportID;
        const exportFailedTime = reportID ? data[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`]?.exportFailedTime : undefined;
        if (!reportID || !exportFailedTime) {
            continue;
        }
        const reportActions = Object.values(data[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] ?? {});
        const lastIntegrationsMessage = findActionByCreated(reportActions, [CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE], 'latest');
        failedExportReports.push({
            reportID,
            exportFailedTime: String(exportFailedTime),
            exportFailedDate: getExportFailedDate(data, reportID),
            exportFailedReason: getExportFailedReason(data, reportID, lastIntegrationsMessage),
            snapshotReport,
        });
    }

    return failedExportReports.sort((first, second) => {
        const timeDifference = Number(second.exportFailedTime) - Number(first.exportFailedTime);
        if (timeDifference !== 0) {
            return timeDifference;
        }
        return first.reportID < second.reportID ? 1 : -1;
    });
}

/**
 * Returns true when an admin can export the report again or ignore its failed export.
 * The fields of the live report replace the fields of the snapshot report, because only the live report holds the changes of this device.
 */
function canRetryFailedExport(liveReport: OnyxEntry<Report>, liveReportActions: OnyxEntry<ReportActions> | ReportAction[], snapshotReport: OnyxEntry<Report>): boolean {
    if (liveReport?.pendingFields?.export || liveReport?.isExportedToIntegration || isExportInProgress(liveReportActions)) {
        return false;
    }
    // An optimistic update can write a live report that holds only a few fields. Therefore the snapshot supplies the other fields.
    return canBeExported(liveReport ? {...snapshotReport, ...liveReport} : snapshotReport);
}

/**
 * Returns true when the #admins room of the policy reports a failed export.
 */
function hasAdminsRoomExportFailure(adminsReport: OnyxEntry<Report>): boolean {
    return Object.values(adminsReport?.errorFields?.exportFailed ?? {}).some((error) => error != null);
}

/**
 * Returns true when the policy has failed exports and its accounting connection works now.
 * The function reads the #admins room from `state` after the connection check.
 * Therefore a `useOnyxState` selector subscribes to the room only when the room can change the result.
 */
function hasFailedExportsToRetry(policy: OnyxEntry<Policy>, state: OnyxStateView): boolean {
    const adminsReportID = policy?.chatReportIDAdmins;
    if (!adminsReportID || !getWorkingConnectionName(policy)) {
        return false;
    }
    return hasAdminsRoomExportFailure(state[`${ONYXKEYS.COLLECTION.REPORT}${adminsReportID}`]);
}

/**
 * Returns true when the expense report has a failed export that the current user can export again now.
 *
 * @param exportFailedTime - The `exportFailedTime` name-value pair of the live report
 */
function shouldShowFailedExportToRetry(
    report: OnyxEntry<Report>,
    reportActions: OnyxEntry<ReportActions> | ReportAction[],
    exportFailedTime: string | number | undefined,
    policy: OnyxEntry<Policy>,
    currentUserLogin: string,
): boolean {
    if (!policy || !getWorkingConnectionName(policy)) {
        return false;
    }
    return canExportToIntegration(policy, currentUserLogin) && hasExportError(report, exportFailedTime) && canRetryFailedExport(report, reportActions, report);
}

export {
    canRetryFailedExport,
    getFailedExportReports,
    getFailedExportsQueryJSON,
    getWorkingConnectionName,
    hasAdminsRoomExportFailure,
    hasFailedExportsToRetry,
    shouldShowFailedExportToRetry,
};
export type {FailedExportReport};
