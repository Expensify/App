import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {getExportLabelForConnection} from '@libs/AccountingUtils';
import {exportReportToCSV, reExportFailedReports} from '@libs/actions/Report';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import fileDownload from '@libs/fileDownload';
import {translate} from '@libs/Localize';
import * as NetworkState from '@libs/NetworkState';
import {buildOptimisticExportIntegrationAction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import waitForBatchedUpdates from 'tests/utils/waitForBatchedUpdates';

import createRandomTransaction from '../utils/collections/transaction';

const translateForTest: LocalizedTranslate = (path, ...parameters) => translate(CONST.LOCALES.EN, path, ...parameters);

const REPORT_ID = 'report1';

jest.mock('@libs/fileDownload');
jest.mock('@libs/Network/enhanceParameters', () => ({
    __esModule: true,
    default: (_: string, params: Record<string, unknown>) => params,
}));

const mockFileDownload = jest.mocked(fileDownload);
let writeSpy: jest.SpiedFunction<typeof API.write>;

describe('reExportFailedReports', () => {
    beforeEach(() => {
        writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('uses the server time and workspace export label on every optimistic retry', () => {
        // Given a batch of failed Intuit Enterprise Suite exports and a server clock behind the device
        const reportIDs = [REPORT_ID, 'report2'];
        const serverTime = '2026-11-29 08:00:00.000';
        const connectionName = CONST.POLICY.CONNECTIONS.NAME.QBO;
        const exportLabel = CONST.EXPORT_LABELS.INTUIT_ENTERPRISE_SUITE;
        jest.spyOn(NetworkState, 'getServerAnchoredDBTime').mockReturnValue(serverTime);

        // When the admin retries the batch
        reExportFailedReports(
            reportIDs.map((reportID) => ({reportID})),
            connectionName,
            'admins-room',
            'export-failure',
            exportLabel,
        );

        // Then each start shows the workspace’s integration label and can be ordered against the server outcome
        const [, params, updates] = writeSpy.mock.calls.at(0) ?? [];
        expect(params).toMatchObject({connectionName});
        for (const reportID of reportIDs) {
            const actions: unknown = updates?.optimisticData?.find(({key}) => key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`)?.value;
            expect(Object.values(actions && typeof actions === 'object' ? actions : {})).toEqual([
                expect.objectContaining({created: serverTime, originalMessage: expect.objectContaining({label: exportLabel})}),
            ]);
        }
    });

    it('puts failure feedback on the workspace alert and rolls back the pending exports', () => {
        // Given the workspace alert covers two failed reports, including one that might not be cached
        const reportIDs = [REPORT_ID, 'report2'];
        const adminsRoomReportID = 'admins-room';
        const reportActionID = 'export-failure';
        const retryStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${adminsRoomReportID}`;
        const connectionName = CONST.POLICY.CONNECTIONS.NAME.NETSUITE;

        // When the admin retries the export from the workspace alert
        reExportFailedReports(
            reportIDs.map((reportID) => ({reportID})),
            connectionName,
            adminsRoomReportID,
            reportActionID,
            CONST.EXPORT_LABELS.NETSUITE,
        );

        // Then Auth receives the optimistic action IDs it needs to reconcile the reports, and a rejection removes those same actions.
        const [command, params, updates] = writeSpy.mock.calls.at(0) ?? [];
        expect(command).toBe(WRITE_COMMANDS.REPORT_EXPORT);
        expect(params).toMatchObject({reportIDList: reportIDs, connectionName, type: 'MANUAL'});
        expect(updates?.optimisticData).toContainEqual({
            onyxMethod: 'merge',
            key: retryStateKey,
            value: {exportRetryByActionID: {[reportActionID]: {isLoading: true, hasError: false}}},
        });
        expect(updates?.failureData).toContainEqual({
            onyxMethod: 'merge',
            key: retryStateKey,
            value: {exportRetryByActionID: {[reportActionID]: {isLoading: false, hasError: true}}},
        });
        const optimisticReportActions: Record<string, string> = {};
        for (const reportID of reportIDs) {
            const actionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`;
            const actions: unknown = updates?.optimisticData?.find(({key}) => key === actionsKey)?.value;
            const actionIDs = Object.keys(actions && typeof actions === 'object' ? actions : {});
            expect(actionIDs).toHaveLength(1);
            const [actionID = ''] = actionIDs;
            optimisticReportActions[reportID] = actionID;
            expect(updates?.failureData?.filter(({key}) => key === actionsKey)).toEqual([{onyxMethod: 'merge', key: actionsKey, value: {[actionID]: null}}]);

            const key = `${ONYXKEYS.COLLECTION.REPORT}${reportID}`;
            expect(updates?.failureData?.filter((update) => update.key === key)).toEqual([{onyxMethod: 'merge', key, value: {pendingFields: {export: null}}}]);
        }
        expect(params).toMatchObject({optimisticReportActions: JSON.stringify(optimisticReportActions)});
        expect(updates?.successData).toEqual([{onyxMethod: 'merge', key: retryStateKey, value: {exportRetryByActionID: {[reportActionID]: null}}}]);
    });

    it('skips pending reports even after Search clears the optimistic action', () => {
        // Given a pending manual export, an accepted Search export that is still running, and an uncached report
        const connection = CONST.POLICY.CONNECTIONS.NAME.NETSUITE;
        const pendingExport = buildOptimisticExportIntegrationAction(connection);
        const acceptedExport = {...pendingExport, pendingAction: null};
        const reports = [
            {reportID: REPORT_ID, reportActions: {[pendingExport.reportActionID]: pendingExport}},
            {reportID: 'report2', reportActions: {[acceptedExport.reportActionID]: acceptedExport}, isExportPending: true},
            {reportID: 'report3'},
        ];

        // When the admin retries the batch from the workspace alert
        reExportFailedReports(reports, connection, 'admins-room', 'export-failure', CONST.EXPORT_LABELS.NETSUITE);

        // Then only the uncached report receives a new request and optimistic updates
        expect(writeSpy).toHaveBeenCalledTimes(1);
        const [command, params, updates] = writeSpy.mock.calls.at(0) ?? [];
        expect(command).toBe(WRITE_COMMANDS.REPORT_EXPORT);
        expect(params).toMatchObject({reportIDList: ['report3']});
        const optimisticKeys = updates?.optimisticData?.map(({key}) => key);
        expect(optimisticKeys).not.toContain(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`);
        expect(optimisticKeys).not.toContain(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}report2`);
    });

    it('does not queue a retry when every failed report already has an export in progress', () => {
        // Given the only failed report has a pending export
        const connection = CONST.POLICY.CONNECTIONS.NAME.NETSUITE;
        const pendingExport = buildOptimisticExportIntegrationAction(connection);
        const reports = [{reportID: REPORT_ID, reportActions: {[pendingExport.reportActionID]: pendingExport}}];

        // When the admin presses retry again from the workspace alert
        const didQueueRetry = reExportFailedReports(reports, connection, 'admins-room', 'export-failure', CONST.EXPORT_LABELS.NETSUITE);

        // Then the alert can explain why the current export was left in progress
        expect(didQueueRetry).toBe(false);
        expect(writeSpy).not.toHaveBeenCalled();
    });

    it('queues a retry with the COUNT connection key and export label', () => {
        // Given a failed report on a workspace with COUNT selected for export
        const connectionName = CONST.POLICY.CONNECTIONS.NAME.COUNT;
        const exportLabel = getExportLabelForConnection(connectionName);

        // When the admin retries the report
        reExportFailedReports([{reportID: REPORT_ID}], connectionName, 'admins-room', 'export-failure', exportLabel);

        // Then the request uses the COUNT key and the optimistic action names the destination
        const [command, params, updates] = writeSpy.mock.calls.at(0) ?? [];
        expect(command).toBe(WRITE_COMMANDS.REPORT_EXPORT);
        expect(params).toMatchObject({connectionName, reportIDList: [REPORT_ID], type: 'MANUAL'});
        const actions: unknown = updates?.optimisticData?.find(({key}) => key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`)?.value;
        expect(Object.values(actions && typeof actions === 'object' ? actions : {})).toEqual([
            expect.objectContaining({originalMessage: expect.objectContaining({label: CONST.EXPORT_LABELS.COUNT})}),
        ]);
    });
});

describe('exportReportToCSV', () => {
    let appendSpy: jest.SpyInstance;

    beforeAll(() => {
        // exportReportToCSV translates the downloaded file's name, which needs the real en locale loaded.
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        jest.clearAllMocks();
        appendSpy = jest.spyOn(FormData.prototype, 'append');
    });

    afterEach(() => {
        appendSpy.mockRestore();
    });

    it('requests the export by report id when the selected transactions cover every non-deleted transaction on the report', () => {
        // Given a report whose only transaction is the one passed in the export's transaction ID list
        const transaction: Transaction = {...createRandomTransaction(1), reportID: REPORT_ID};

        // When the report is exported to CSV using the report's currently loaded transactions
        exportReportToCSV({reportID: REPORT_ID, transactionIDList: [transaction.transactionID]}, jest.fn(), translateForTest, [transaction]);

        // Then the download is requested for the report id itself, since the selection matches the whole report and the backend can export by report
        expect(appendSpy).toHaveBeenCalledWith('reportID', REPORT_ID);
        expect(mockFileDownload).toHaveBeenCalledTimes(1);
    });

    it('falls back to reportID -1 when the selected transactions do not cover every non-deleted transaction on the report', () => {
        // Given a report with two transactions, but only one of them selected for export
        const selectedTransaction: Transaction = {...createRandomTransaction(1), reportID: REPORT_ID};
        const unselectedTransaction: Transaction = {...createRandomTransaction(2), reportID: REPORT_ID};

        // When only the selected transaction is exported
        exportReportToCSV({reportID: REPORT_ID, transactionIDList: [selectedTransaction.transactionID]}, jest.fn(), translateForTest, [selectedTransaction, unselectedTransaction]);

        // Then the backend is asked to export by the explicit transaction ID list instead of by report id, since exporting by report id would incorrectly pull in the unselected transaction too
        expect(appendSpy).toHaveBeenCalledWith('reportID', '-1');
    });

    it('does not count a pending-delete transaction against a full-report match', () => {
        // Given a report with one active transaction and one pending-delete transaction, and only the active transaction selected
        const activeTransaction: Transaction = {...createRandomTransaction(1), reportID: REPORT_ID};
        const deletedTransaction: Transaction = {...createRandomTransaction(2), reportID: REPORT_ID, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};

        // When the active transaction is exported
        exportReportToCSV({reportID: REPORT_ID, transactionIDList: [activeTransaction.transactionID]}, jest.fn(), translateForTest, [activeTransaction, deletedTransaction]);

        // Then the download is still requested for the report id itself, since the pending-delete transaction shouldn't be counted as part of the report's active transactions
        expect(appendSpy).toHaveBeenCalledWith('reportID', REPORT_ID);
    });
});
