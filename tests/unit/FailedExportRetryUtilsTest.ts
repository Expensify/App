import {
    canRetryFailedExport,
    getFailedExportReports,
    getFailedExportsQueryJSON,
    getWorkingConnectionName,
    hasAdminsRoomExportFailure,
    hasFailedExportsToRetry,
    shouldShowFailedExportToRetry,
} from '@libs/FailedExportRetryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, SearchResults} from '@src/types/onyx';
import type {ConnectionLastSync} from '@src/types/onyx/Policy';

import type {OnyxStateView} from 'react-native-onyx';

import createMock from '../utils/createMock';

const POLICY_ID = 'ABC123';
const ADMINS_REPORT_ID = '900';
// The server keys each failed export by its time in epoch microseconds
const EXPORT_FAILED_KEY = '1765000000000000';

function buildPolicy(lastSync: Partial<ConnectionLastSync> = {}, overrides: Partial<Policy> = {}): Policy {
    return createMock<Policy>({
        id: POLICY_ID,
        name: 'Acme',
        role: CONST.POLICY.ROLE.ADMIN,
        chatReportIDAdmins: Number(ADMINS_REPORT_ID),
        connections: {
            quickbooksOnline: {
                config: {},
                data: {},
                lastSync: {isSuccessful: true, isAuthenticationError: false, isConnected: true, source: 'AUTOSYNC', ...lastSync},
            },
        },
        ...overrides,
    });
}

function buildExpenseReport(reportID: string, overrides: Partial<Report> = {}): Report {
    return {
        reportID,
        policyID: POLICY_ID,
        type: CONST.REPORT.TYPE.EXPENSE,
        reportName: `Report ${reportID}`,
        stateNum: CONST.REPORT.STATE_NUM.APPROVED,
        statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        total: -1000,
        currency: 'USD',
        ...overrides,
    };
}

function buildSnapshotData(entries: Array<{reportID: string; exportFailedTime?: string}>): SearchResults['data'] {
    const data: SearchResults['data'] = {};
    for (const {reportID, exportFailedTime} of entries) {
        data[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = buildExpenseReport(reportID);
        data[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`] = {exportFailedTime};
    }
    return data;
}

function buildPendingExportAction(): ReportAction {
    return createMock<ReportAction>({
        reportActionID: '1',
        actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
        created: '2026-12-01 10:00:00.000',
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        originalMessage: {label: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.quickbooksOnline, markedManually: false},
    });
}

describe('FailedExportRetryUtils', () => {
    describe('getFailedExportsQueryJSON', () => {
        it('asks Search for the expense reports of the policy with a current failed export, newest failure first', () => {
            // Given a policy

            // When we build the Search query for its failed exports
            const queryJSON = getFailedExportsQueryJSON(POLICY_ID);

            // Then the query matches the expense reports of the policy whose export failed at any time and that the integration has not accepted since
            expect(queryJSON?.inputQuery).toContain(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}`);
            expect(queryJSON?.inputQuery).toContain(`policyID:${POLICY_ID}`);
            expect(queryJSON?.inputQuery).toContain(`-${CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED}:${CONST.SEARCH.DATE_PRESETS.NEVER}`);

            // And the newest failure comes first
            expect(queryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED);
            expect(queryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.DESC);
        });

        it('gives the same hash to the same policy', () => {
            // Given two queries for the same policy, and one query for another policy

            // When we build them
            const firstHash = getFailedExportsQueryJSON(POLICY_ID)?.hash;
            const secondHash = getFailedExportsQueryJSON(POLICY_ID)?.hash;
            const otherPolicyHash = getFailedExportsQueryJSON('OTHER')?.hash;

            // Then the hash identifies one snapshot per policy, so every screen reads the same results
            expect(firstHash).toBe(secondHash);
            expect(firstHash).not.toBe(otherPolicyHash);
        });
    });

    describe('getFailedExportReports', () => {
        it('returns the reports with a failed export time, newest failure first', () => {
            // Given a snapshot with three failed exports in random order, and one report whose failure the server cleared
            const data = buildSnapshotData([
                {reportID: '1', exportFailedTime: '1765000000000000'},
                {reportID: '2', exportFailedTime: '1765900000000000'},
                {reportID: '3'},
                {reportID: '4', exportFailedTime: '1765500000000000'},
            ]);

            // When we read the failed exports from the snapshot
            const failedExportReports = getFailedExportReports(data);

            // Then the report without a failure time is left out, and the newest failure is first
            expect(failedExportReports.map((report) => report.reportID)).toEqual(['2', '4', '1']);
            expect(failedExportReports.at(0)?.exportFailedTime).toBe('1765900000000000');
            expect(failedExportReports.at(0)?.snapshotReport.reportName).toBe('Report 2');
        });

        it('gives the failure time in the UTC database format', () => {
            // Given a failed export time in epoch microseconds, which is how the server stores it
            const data = buildSnapshotData([{reportID: '1', exportFailedTime: String(Date.UTC(2026, 11, 1, 10, 30) * 1000)}]);

            // When we read the failed exports from the snapshot
            const failedExportReports = getFailedExportReports(data);

            // Then the row has the UTC time in the database format, which the page converts to the local date
            expect(failedExportReports.at(0)?.exportFailedDate).toBe('2026-12-01 10:30:00.000');
        });

        it('orders two failures at the same time by the newest report first', () => {
            // Given two failed exports with the same time
            const data = buildSnapshotData([
                {reportID: '10', exportFailedTime: '1765000000000000'},
                {reportID: '20', exportFailedTime: '1765000000000000'},
            ]);

            // When we read the failed exports from the snapshot
            const failedExportReports = getFailedExportReports(data);

            // Then the order is stable, so the list does not jump between renders
            expect(failedExportReports.map((report) => report.reportID)).toEqual(['20', '10']);
        });

        it('gives the text of the newest integration message as the reason for the failure', () => {
            // Given a failed export with an older failure message and a newer one
            const data = buildSnapshotData([{reportID: '1', exportFailedTime: '1765000000000000'}]);
            data[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1`] = {
                old: createMock<ReportAction>({
                    reportActionID: 'old',
                    actionName: CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE,
                    created: '2025-12-05 10:00:00.000',
                    originalMessage: {result: {success: false, messages: ['The vendor does not exist.']}},
                }),
                new: createMock<ReportAction>({
                    reportActionID: 'new',
                    actionName: CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE,
                    created: '2025-12-06 10:00:00.000',
                    originalMessage: {result: {success: true, messages: ['Invalid credentials, please check the configuration of your connection.']}},
                }),
            };

            // When we read the failed exports from the snapshot
            const failedExportReports = getFailedExportReports(data);

            // Then the row has the text of the newest message, which tells why the current export failed
            expect(failedExportReports.at(0)?.exportFailedReason).toBe('Invalid credentials, please check the configuration of your connection.');
        });

        it('returns nothing before Search responds', () => {
            // Given no snapshot data

            // When we read the failed exports
            // Then the list is empty
            expect(getFailedExportReports(undefined)).toEqual([]);
        });
    });

    describe('canRetryFailedExport', () => {
        it('allows an approved expense report', () => {
            // Given an approved expense report with no export in flight
            const report = buildExpenseReport('1');

            // When we check whether an admin can act on its failed export
            // Then the admin can, because the integration accepts an approved report
            expect(canRetryFailedExport(report, [], report)).toBe(true);
        });

        it('excludes a report that this device is exporting now', () => {
            // Given a report with a pending export field
            const snapshotReport = buildExpenseReport('1');
            const liveReport = buildExpenseReport('1', {pendingFields: {export: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}});

            // When we check whether an admin can act on its failed export
            // Then the admin cannot, because a second export would duplicate the first
            expect(canRetryFailedExport(liveReport, [], snapshotReport)).toBe(false);
        });

        it('excludes a report that the integration accepted', () => {
            // Given a report that a later export sent to the integration
            const snapshotReport = buildExpenseReport('1');
            const liveReport = buildExpenseReport('1', {isExportedToIntegration: true});

            // When we check whether an admin can act on its failed export
            // Then the admin cannot, because the report is already in the integration
            expect(canRetryFailedExport(liveReport, [], snapshotReport)).toBe(false);
        });

        it('excludes a report with an export in progress', () => {
            // Given a report whose export action waits for the server
            const report = buildExpenseReport('1');

            // When we check whether an admin can act on its failed export
            // Then the admin cannot, until the server answers
            expect(canRetryFailedExport(report, [buildPendingExportAction()], report)).toBe(false);
        });

        it('excludes a report that the integration does not accept', () => {
            // Given a live report that went back to the open state
            const snapshotReport = buildExpenseReport('1');
            const liveReport = buildExpenseReport('1', {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});

            // When we check whether an admin can act on its failed export
            // Then the admin cannot, because the fields of the live report replace the fields of the snapshot report
            expect(canRetryFailedExport(liveReport, [], snapshotReport)).toBe(false);
        });

        it('uses the snapshot report when the live report holds only a few fields', () => {
            // Given a snapshot report, and a live report that an optimistic update wrote with one field only
            const snapshotReport = buildExpenseReport('1');
            const liveReport = createMock<Report>({hasExportError: false});

            // When we check whether an admin can act on its failed export
            // Then the snapshot supplies the status, so the row stays in the list
            expect(canRetryFailedExport(liveReport, [], snapshotReport)).toBe(true);
        });
    });

    describe('getWorkingConnectionName', () => {
        it('returns the connection after a successful sync', () => {
            // Given a QBO connection whose last sync succeeded
            const policy = buildPolicy();

            // When we ask for the working connection
            // Then we get QBO
            expect(getWorkingConnectionName(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.QBO);
        });

        it('returns nothing while the connection has an authentication error', () => {
            // Given a QBO connection whose last sync failed to authenticate
            const policy = buildPolicy({isSuccessful: false, isAuthenticationError: true});

            // When we ask for the working connection
            // Then there is none, because an export would fail again
            expect(getWorkingConnectionName(policy)).toBeUndefined();
        });

        it('returns nothing after a failed sync', () => {
            // Given a QBO connection whose last sync failed for another reason
            const policy = buildPolicy({isSuccessful: false});

            // When we ask for the working connection
            // Then there is none, because the admin must fix the connection first
            expect(getWorkingConnectionName(policy)).toBeUndefined();
        });

        it('returns nothing for an unverified connection', () => {
            // Given a NetSuite connection that never synced successfully
            const policy = createMock<Policy>({
                id: POLICY_ID,
                connections: {netsuite: {verified: false, lastSync: {isSuccessful: true}}},
            });

            // When we ask for the working connection
            // Then there is none
            expect(getWorkingConnectionName(policy)).toBeUndefined();
        });

        it('returns nothing without a connection', () => {
            // Given a policy without an accounting connection
            const policy = createMock<Policy>({id: POLICY_ID});

            // When we ask for the working connection
            // Then there is none
            expect(getWorkingConnectionName(policy)).toBeUndefined();
        });
    });

    describe('hasAdminsRoomExportFailure', () => {
        it('follows the exportFailed error field of the #admins room', () => {
            // Given an #admins room with a failed export, and one whose failure the server cleared
            const roomWithFailure = createMock<Report>({reportID: ADMINS_REPORT_ID, errorFields: {exportFailed: {[EXPORT_FAILED_KEY]: 'Export failed'}}});
            const clearedRoom = createMock<Report>({reportID: ADMINS_REPORT_ID, errorFields: {exportFailed: {[EXPORT_FAILED_KEY]: null}}});

            // When we check each room
            // Then only the room with a current error reports a failure
            expect(hasAdminsRoomExportFailure(roomWithFailure)).toBe(true);
            expect(hasAdminsRoomExportFailure(clearedRoom)).toBe(false);
            expect(hasAdminsRoomExportFailure(undefined)).toBe(false);
        });
    });

    describe('hasFailedExportsToRetry', () => {
        const adminsRoomWithFailure = createMock<Report>({reportID: ADMINS_REPORT_ID, errorFields: {exportFailed: {[EXPORT_FAILED_KEY]: 'Export failed'}}});

        function buildState(adminsReport: Report | undefined): OnyxStateView {
            return createMock<OnyxStateView>({[`${ONYXKEYS.COLLECTION.REPORT}${ADMINS_REPORT_ID}` as const]: adminsReport});
        }

        it('reports failed exports while the connection works', () => {
            // Given a working connection and an #admins room with a failed export
            const policy = buildPolicy();

            // When we check the policy
            // Then it has failed exports to retry
            expect(hasFailedExportsToRetry(policy, buildState(adminsRoomWithFailure))).toBe(true);
        });

        it('reports nothing while the connection fails', () => {
            // Given an #admins room with a failed export, and a connection with an authentication error
            const policy = buildPolicy({isSuccessful: false, isAuthenticationError: true});

            // When we check the policy
            // Then it has nothing to retry, because the connection error already tells the admin what to fix
            expect(hasFailedExportsToRetry(policy, buildState(adminsRoomWithFailure))).toBe(false);
        });

        it('reports nothing when the #admins room has no failed export', () => {
            // Given a working connection and an #admins room without an export error
            const policy = buildPolicy();

            // When we check the policy
            // Then it has nothing to retry
            expect(hasFailedExportsToRetry(policy, buildState(createMock<Report>({reportID: ADMINS_REPORT_ID})))).toBe(false);
        });
    });

    describe('shouldShowFailedExportToRetry', () => {
        const ADMIN_LOGIN = 'admin@example.com';
        const SUBMITTER_LOGIN = 'submitter@example.com';

        it('shows the status for an exportable report with an export error', () => {
            // Given an approved report with an export error and a working connection
            const report = buildExpenseReport('1', {hasExportError: true});

            // When we decide the status of the report for an admin
            // Then the admin sees that the export can run again
            expect(shouldShowFailedExportToRetry(report, [], undefined, buildPolicy(), ADMIN_LOGIN)).toBe(true);
        });

        it('shows the status to an admin who is not the exporter, from the exportFailedTime name-value pair', () => {
            // Given an approved report whose export failed for another admin. Therefore the server sends this admin no export error fields.
            const report = buildExpenseReport('1');

            // When we decide the status of the report with its exportFailedTime name-value pair
            // Then the admin sees that the export can run again
            expect(shouldShowFailedExportToRetry(report, [], '1708946640843000', buildPolicy(), ADMIN_LOGIN)).toBe(true);
        });

        it('shows the status to the preferred exporter', () => {
            // Given a report with an export error, and a member who is the preferred exporter of the connection
            const report = buildExpenseReport('1', {hasExportError: true});
            const policy = buildPolicy(
                {},
                {
                    role: CONST.POLICY.ROLE.USER,
                    connections: {
                        quickbooksOnline: createMock<NonNullable<NonNullable<Policy['connections']>['quickbooksOnline']>>({
                            config: {export: {exporter: SUBMITTER_LOGIN}},
                            data: {},
                            lastSync: {isSuccessful: true, isAuthenticationError: false, isConnected: true, source: 'AUTOSYNC'},
                        }),
                    },
                },
            );

            // When we decide the status of the report for that member
            // Then the member sees the status, because the member can export the report
            expect(shouldShowFailedExportToRetry(report, [], undefined, policy, SUBMITTER_LOGIN)).toBe(true);
        });

        it('hides the status from a member who cannot export', () => {
            // Given a report with an export error, and a member who is neither an admin nor the preferred exporter
            const report = buildExpenseReport('1', {hasExportError: true});
            const policy = buildPolicy({}, {role: CONST.POLICY.ROLE.USER});

            // When we decide the status of the report for that member
            // Then the status is hidden, because the member cannot export the report
            expect(shouldShowFailedExportToRetry(report, [], undefined, policy, SUBMITTER_LOGIN)).toBe(false);
        });

        it('hides the status while the connection fails', () => {
            // Given a report with an export error and a connection whose last sync failed
            const report = buildExpenseReport('1', {hasExportError: true});

            // When we decide the status of the report
            // Then the status is hidden, because the export would fail again
            expect(shouldShowFailedExportToRetry(report, [], undefined, buildPolicy({isSuccessful: false}), ADMIN_LOGIN)).toBe(false);
        });

        it('hides the status without an export error', () => {
            // Given an approved report without an export error
            const report = buildExpenseReport('1');

            // When we decide the status of the report
            // Then the status is hidden
            expect(shouldShowFailedExportToRetry(report, [], undefined, buildPolicy(), ADMIN_LOGIN)).toBe(false);
        });

        it('hides the status while an export is in progress', () => {
            // Given a report with an export error and a new export that waits for the server
            const report = buildExpenseReport('1', {hasExportError: true});

            // When we decide the status of the report
            // Then the status is hidden until the server answers
            expect(shouldShowFailedExportToRetry(report, [buildPendingExportAction()], undefined, buildPolicy(), ADMIN_LOGIN)).toBe(false);
        });
    });
});
