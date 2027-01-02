import type {LocalizedTranslate} from '@components/LocaleContextProvider';
import type {SelectedReports, SelectedTransactions} from '@components/Search/types';

import {prepareRejectMoneyRequestData, rejectExpenseReport, rejectMoneyRequest} from '@libs/actions/IOU/RejectMoneyRequest';
import {
    deleteSavedSearch,
    exportSearchItemsToCSV,
    getChatReportWithFallback,
    getExportTemplates,
    getFooterConvertedAmounts,
    getPayOption,
    getSearchApproveOnyxData,
    openSearch,
    openSearchTagFiltersPage,
    openSearchUserFiltersPage,
    queueExportSearchItemsToCSV,
    queueExportSearchWithTemplate,
    rejectExpenseReportsOnSearch,
    rejectMoneyRequestsOnSearch,
    saveSearch,
    saveSearchFilters,
    search,
    setReportDataFromSearchResults,
    setSearchUserFiltersState,
} from '@libs/actions/Search';
import {makeRequestWithSideEffects, waitForWrites, read, write} from '@libs/API';
import type {OpenSearchTagFiltersPageResponse, OpenSearchUserFiltersPageResponse} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import fileDownload from '@libs/fileDownload';
import {translate} from '@libs/Localize';
import Log from '@libs/Log';
import enhanceParameters from '@libs/Network/enhanceParameters';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON, normalizeDatePresetsInQuery} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {ExportTemplate, Policy, Report, ReportTransactionsAndViolationsByReportID, SearchTagFilterItem, SearchUserFiltersState, Transaction} from '@src/types/onyx';
import type {AnyOnyxUpdate} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const translateForTest: LocalizedTranslate = (path, ...parameters) => translate(CONST.LOCALES.EN, path, ...parameters);

jest.mock('@libs/API');
jest.mock('@libs/fileDownload');
jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {
        isHybridApp: jest.fn(() => false),
    },
}));
jest.mock('@libs/Network/enhanceParameters', () => ({
    __esModule: true,
    default: jest.fn((_: string, params: Record<string, unknown>) => params),
}));
jest.mock('@libs/actions/IOU/RejectMoneyRequest', () => ({
    rejectMoneyRequest: jest.fn(),
    prepareRejectMoneyRequestData: jest.fn(),
    rejectExpenseReport: jest.fn(),
}));

const mockWrite = jest.mocked(write);
const mockMakeRequestWithSideEffects = jest.mocked(makeRequestWithSideEffects);
const mockWaitForWrites = jest.mocked(waitForWrites);
const mockFileDownload = jest.mocked(fileDownload);
const mockRead = jest.mocked(read);

function getWriteOptions(): {optimisticData: AnyOnyxUpdate[]; failureData: AnyOnyxUpdate[]} {
    const options = mockWrite.mock.calls.at(-1)?.at(2);
    if (
        !options ||
        typeof options !== 'object' ||
        !('optimisticData' in options) ||
        !Array.isArray(options.optimisticData) ||
        !('failureData' in options) ||
        !Array.isArray(options.failureData)
    ) {
        throw new Error('write was not called with optimistic options');
    }
    return {optimisticData: options.optimisticData, failureData: options.failureData};
}

function getReadOptions(): {optimisticData: AnyOnyxUpdate[]; failureData: AnyOnyxUpdate[]} {
    const options = mockRead.mock.calls.at(-1)?.at(2);
    if (
        !options ||
        typeof options !== 'object' ||
        !('optimisticData' in options) ||
        !Array.isArray(options.optimisticData) ||
        !('failureData' in options) ||
        !Array.isArray(options.failureData)
    ) {
        throw new Error('read was not called with optimistic options');
    }
    return {optimisticData: options.optimisticData, failureData: options.failureData};
}

function getQueryJSON(query = '') {
    const queryJSON = buildSearchQueryJSON(query);
    if (!queryJSON) {
        throw new Error('Query JSON should be defined for test setup');
    }

    return queryJSON;
}

describe('SearchActions', () => {
    beforeEach(() => jest.clearAllMocks());

    describe('getSearchApproveOnyxData', () => {
        it('removes an approved bill from the Needs approval snapshot', () => {
            // Given a bill being approved from the Needs approval search
            const reportID = '123';
            const searchHash = 456;

            // When approval creates its Search updates
            const onyxData = getSearchApproveOnyxData(searchHash, reportID, CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE);

            // Then success removes the bill from that snapshot
            expect(onyxData.successData).toContainEqual(
                expect.objectContaining({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${searchHash}`,
                    value: {data: {[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: null}},
                }),
            );
        });
    });

    describe('saveSearch', () => {
        const savedSearchID = '123456789';
        const queryJSON = getQueryJSON('type:expense status:all');

        it('keys the optimistic, failure, and success data by the provided savedSearchID', () => {
            saveSearch({id: savedSearchID, queryJSON, newName: 'My search'});

            expect(mockWrite).toHaveBeenCalledWith(
                WRITE_COMMANDS.SAVE_SEARCH,
                {jsonQuery: JSON.stringify(queryJSON), savedSearchID, newName: 'My search'},
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.SAVED_SEARCHES,
                            value: {[savedSearchID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, name: 'My search', query: queryJSON.inputQuery}},
                        },
                    ],
                    failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SAVED_SEARCHES, value: {[savedSearchID]: null}}],
                    successData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SAVED_SEARCHES, value: {[savedSearchID]: {pendingAction: null}}}],
                },
            );
        });

        it('falls back to the input query for the name when no name is given', () => {
            saveSearch({id: savedSearchID, queryJSON});

            expect(mockWrite).toHaveBeenCalledWith(
                WRITE_COMMANDS.SAVE_SEARCH,
                {jsonQuery: JSON.stringify(queryJSON), savedSearchID, newName: queryJSON.inputQuery},
                expect.objectContaining({
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.SAVED_SEARCHES,
                            value: {[savedSearchID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, name: queryJSON.inputQuery, query: queryJSON.inputQuery}},
                        },
                    ],
                }),
            );
        });

        it('saves a year to date query with this year', () => {
            // Given a query on the deprecated year to date preset
            const yearToDateQueryJSON = getQueryJSON('type:expense date:year-to-date');

            // When it's saved
            saveSearch({id: savedSearchID, queryJSON: yearToDateQueryJSON, newName: 'My search'});

            // Then the saved query uses this year, so the saved search opens with the preset the date picker lists
            const savedQueryJSON = getQueryJSON(normalizeDatePresetsInQuery(yearToDateQueryJSON.inputQuery));
            expect(savedQueryJSON.inputQuery).toContain(`date:${CONST.SEARCH.DATE_PRESETS.THIS_YEAR}`);
            expect(mockWrite).toHaveBeenCalledWith(
                WRITE_COMMANDS.SAVE_SEARCH,
                {jsonQuery: JSON.stringify(savedQueryJSON), savedSearchID, newName: 'My search'},
                expect.objectContaining({
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.SAVED_SEARCHES,
                            value: {[savedSearchID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, name: 'My search', query: savedQueryJSON.inputQuery}},
                        },
                    ],
                }),
            );
        });
    });

    describe('deleteSavedSearch', () => {
        it('sends the optimistic DELETE, failure revert, and success removal of the search and its column widths', () => {
            // Given a saved search
            const savedSearchID = '987654321';

            // When it's deleted
            deleteSavedSearch(savedSearchID);

            // Then once the server confirms, its column widths go too, for every data type its query could have had
            expect(mockWrite).toHaveBeenCalledWith(
                WRITE_COMMANDS.DELETE_SAVED_SEARCH,
                {savedSearchID},
                {
                    optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SAVED_SEARCHES, value: {[savedSearchID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}}],
                    failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SAVED_SEARCHES, value: {[savedSearchID]: {pendingAction: null}}}],
                    successData: [
                        {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SAVED_SEARCHES, value: {[savedSearchID]: null}},
                        {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SEARCH_FILTERS, value: {[savedSearchIDToSearchKey(savedSearchID)]: null}},
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.TABLE_COLUMN_WIDTHS,
                            value: {
                                [`search:expense:${savedSearchIDToSearchKey(savedSearchID)}`]: null,
                                [`search:bill:${savedSearchIDToSearchKey(savedSearchID)}`]: null,
                                [`search:expense-report:${savedSearchIDToSearchKey(savedSearchID)}`]: null,
                                [`search:invoice:${savedSearchIDToSearchKey(savedSearchID)}`]: null,
                                [`search:task:${savedSearchIDToSearchKey(savedSearchID)}`]: null,
                                [`search:trip:${savedSearchIDToSearchKey(savedSearchID)}`]: null,
                                [`search:chat:${savedSearchIDToSearchKey(savedSearchID)}`]: null,
                            },
                        },
                    ],
                },
            );
        });
    });

    describe('saveSearchFilters', () => {
        it('stores the query as the one the Spend tab restores, locally and on the server', () => {
            // Given a query that differs from the stored one by its pins alone, a change that sends no search
            const query = 'type:expense left-pinned-columns:category';

            // When it's saved for the Expenses tab
            saveSearchFilters(CONST.SEARCH.SEARCH_KEYS.EXPENSES, query);

            // Then the tab reads it at once, and the server keeps it for the next session
            expect(mockWrite).toHaveBeenCalledWith(
                WRITE_COMMANDS.SAVE_SEARCH_FILTERS,
                {jsonQuery: JSON.stringify({searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, inputQuery: query})},
                {optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SEARCH_FILTERS, value: {[CONST.SEARCH.SEARCH_KEYS.EXPENSES]: {query}}}]},
            );
        });
    });

    describe('search', () => {
        beforeEach(() => {
            mockWaitForWrites.mockResolvedValue(undefined);
        });

        it('optimistically merges the current query into SEARCH_FILTERS for the search key', async () => {
            const searchKey = CONST.SEARCH.SEARCH_KEYS.EXPENSES;
            const queryJSON = getQueryJSON('type:expense status:all');

            await search({queryJSON, searchKey, isLoading: false});

            expect(mockMakeRequestWithSideEffects).toHaveBeenCalledWith(
                READ_COMMANDS.SEARCH,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SEARCH_FILTERS, value: {[searchKey]: {query: queryJSON.inputQuery}}}]),
                }),
            );
        });
    });

    describe('queueExportSearchItemsToCSV', () => {
        it('passes the groups-only option to the queued export', () => {
            // Given a summary-only export of a grouped search.
            const parameters = {
                jsonQuery: '{}',
                reportIDList: [],
                transactionIDList: [],
                isBasicExport: false,
                exportColumnLabels: '{}',
                exportName: 'Current view (groups only)',
                isGroupsOnly: true,
            };

            // When the export is queued.
            queueExportSearchItemsToCSV(parameters);

            // Then the worker receives the summary-only flag.
            expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.QUEUE_EXPORT_SEARCH_ITEMS_TO_CSV, expect.objectContaining({isGroupsOnly: true}), expect.any(Object));
        });

        it('sets optimistic Onyx data with state preparing and returns exportID', () => {
            const exportID = queueExportSearchItemsToCSV({
                jsonQuery: '{}',
                reportIDList: [],
                transactionIDList: [],
                isBasicExport: true,
                exportColumnLabels: '{}',
                exportName: 'Basic export',
            });

            expect(typeof exportID).toBe('string');
            expect(exportID.length).toBeGreaterThan(0);

            expect(mockWrite).toHaveBeenCalledWith(
                WRITE_COMMANDS.QUEUE_EXPORT_SEARCH_ITEMS_TO_CSV,
                expect.objectContaining({exportID}),
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                expect.objectContaining({optimisticData: expect.any(Array), failureData: expect.any(Array)}),
            );

            const {optimisticData, failureData} = getWriteOptions();
            const exportDownloadUpdate = optimisticData.find((u) => u.key === `${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${exportID}`);
            expect(exportDownloadUpdate).toBeDefined();
            expect(exportDownloadUpdate?.value).toEqual({state: CONST.EXPORT_DOWNLOAD.STATE.PREPARING, exportType: CONST.EXPORT_DOWNLOAD.TYPE.CSV});

            const failureUpdate = failureData.find((u) => u.key === `${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${exportID}`);
            expect(failureUpdate).toBeDefined();
            expect(failureUpdate?.value).toEqual({state: CONST.EXPORT_DOWNLOAD.STATE.FAILED, exportType: CONST.EXPORT_DOWNLOAD.TYPE.CSV});
        });

        it('includes excluded transaction IDs in the queued CSV payload', () => {
            queueExportSearchItemsToCSV({
                jsonQuery: '{}',
                reportIDList: [],
                transactionIDList: ['tx1'],
                excludedTransactionIDList: ['tx2'],
                isBasicExport: true,
                exportColumnLabels: '{}',
                exportName: 'Basic export',
            });

            expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.QUEUE_EXPORT_SEARCH_ITEMS_TO_CSV, expect.objectContaining({excludedTransactionIDList: ['tx2']}), expect.any(Object));
        });

        it('does not add an exclusion field when there are no exclusions', () => {
            queueExportSearchItemsToCSV({
                jsonQuery: '{}',
                reportIDList: [],
                transactionIDList: ['tx1'],
                isBasicExport: true,
                exportColumnLabels: '{}',
                exportName: 'Basic export',
            });

            expect(mockWrite.mock.calls.at(-1)?.at(1)).not.toHaveProperty('excludedTransactionIDList');
        });

        it('leaves the session to the queue instead of baking an authToken into the persisted request', () => {
            // Given a basic CSV export
            // When it is queued
            queueExportSearchItemsToCSV({
                jsonQuery: '{}',
                reportIDList: [],
                transactionIDList: [],
                isBasicExport: true,
                exportColumnLabels: '{}',
                exportName: 'Basic export',
            });

            // Then the parameters are not enhanced up front, so a reauthenticated retry sends the current token instead of a stale one
            expect(enhanceParameters).not.toHaveBeenCalledWith(WRITE_COMMANDS.QUEUE_EXPORT_SEARCH_ITEMS_TO_CSV, expect.anything());
        });
    });

    describe('exportSearchItemsToCSV', () => {
        beforeEach(() => jest.clearAllMocks());

        it('passes the groups-only option in the direct CSV form payload', () => {
            // Given a summary-only export of a grouped search.
            const appendSpy = jest.spyOn(FormData.prototype, 'append');

            // When the export is downloaded directly.
            exportSearchItemsToCSV(
                {
                    jsonQuery: '{}',
                    reportIDList: [],
                    transactionIDList: [],
                    isBasicExport: false,
                    exportColumnLabels: '{}',
                    exportName: 'Current view (groups only)',
                    isGroupsOnly: true,
                },
                jest.fn(),
                translateForTest,
                undefined,
            );

            // Then the API receives the summary-only flag.
            expect(appendSpy).toHaveBeenCalledWith('isGroupsOnly', 'true');
            appendSpy.mockRestore();
        });

        it('includes excluded transaction IDs in the direct CSV form payload', () => {
            const appendSpy = jest.spyOn(FormData.prototype, 'append');

            exportSearchItemsToCSV(
                {
                    jsonQuery: '{}',
                    reportIDList: [],
                    transactionIDList: ['tx1'],
                    excludedTransactionIDList: ['tx2'],
                    isBasicExport: true,
                    exportColumnLabels: '{}',
                    exportName: 'Basic export',
                },
                jest.fn(),
                translateForTest,
                undefined,
            );

            expect(appendSpy).toHaveBeenCalledWith('excludedTransactionIDList', 'tx2');
            expect(mockFileDownload).toHaveBeenCalled();
            appendSpy.mockRestore();
        });

        it('forwards the settlement export mode, entry IDs and feed scope in the direct CSV form payload', () => {
            // Given a settlement export scoped to a single feed
            const appendSpy = jest.spyOn(FormData.prototype, 'append');

            // When it is exported directly to CSV
            exportSearchItemsToCSV(
                {
                    jsonQuery: '{}',
                    reportIDList: [],
                    transactionIDList: [],
                    isBasicExport: false,
                    exportColumnLabels: '{}',
                    exportName: 'Expensify Card Settlements',
                    exportMode: CONST.EXPORT_MODE.EXPENSIFY_CARD_SETTLEMENTS,
                    entryIDs: [123, 456],
                    feedCountry: 'US',
                    policyID: 'policy1',
                },
                jest.fn(),
                translateForTest,
                undefined,
            );

            // Then the form payload carries the settlement mode, entry IDs and feed scope
            expect(appendSpy).toHaveBeenCalledWith('exportMode', CONST.EXPORT_MODE.EXPENSIFY_CARD_SETTLEMENTS);
            expect(appendSpy).toHaveBeenCalledWith('entryIDs', '123,456');
            expect(appendSpy).toHaveBeenCalledWith('feedCountry', 'US');
            expect(appendSpy).toHaveBeenCalledWith('policyID', 'policy1');
            appendSpy.mockRestore();
        });

        it('does not add the settlement fields to a normal direct CSV export', () => {
            // Given a normal basic export with no settlement fields
            const appendSpy = jest.spyOn(FormData.prototype, 'append');

            // When it is exported directly to CSV
            exportSearchItemsToCSV(
                {
                    jsonQuery: '{}',
                    reportIDList: [],
                    transactionIDList: ['tx1'],
                    isBasicExport: true,
                    exportColumnLabels: '{}',
                    exportName: 'Basic export',
                },
                jest.fn(),
                translateForTest,
                undefined,
            );

            // Then no settlement-only fields are appended to the form payload
            const appendedKeys = appendSpy.mock.calls.map((call) => call.at(0));
            expect(appendedKeys).not.toContain('exportMode');
            expect(appendedKeys).not.toContain('entryIDs');
            appendSpy.mockRestore();
        });

        it('includes the report in reportIDList when all of its transactions are selected', () => {
            const appendSpy = jest.spyOn(FormData.prototype, 'append');
            const transaction = {...createRandomTransaction(1), transactionID: 'tx1', reportID: 'report1'};
            const allReportsTransactionsAndViolations: ReportTransactionsAndViolationsByReportID = {
                report1: {transactions: {[transaction.transactionID]: transaction}, violations: {}},
            };

            exportSearchItemsToCSV(
                {
                    jsonQuery: '{}',
                    reportIDList: ['report1'],
                    transactionIDList: ['tx1'],
                    isBasicExport: true,
                    exportColumnLabels: '{}',
                    exportName: 'Basic export',
                },
                jest.fn(),
                translateForTest,
                allReportsTransactionsAndViolations,
            );

            expect(appendSpy).toHaveBeenCalledWith('reportIDList', 'report1');
            appendSpy.mockRestore();
        });

        it('excludes the report from reportIDList when one of its transactions is not selected', () => {
            const appendSpy = jest.spyOn(FormData.prototype, 'append');
            const includedTransaction = {...createRandomTransaction(1), transactionID: 'tx1', reportID: 'report1'};
            const excludedTransaction = {...createRandomTransaction(2), transactionID: 'tx2', reportID: 'report1'};
            const allReportsTransactionsAndViolations: ReportTransactionsAndViolationsByReportID = {
                report1: {
                    transactions: {[includedTransaction.transactionID]: includedTransaction, [excludedTransaction.transactionID]: excludedTransaction},
                    violations: {},
                },
            };

            exportSearchItemsToCSV(
                {
                    jsonQuery: '{}',
                    reportIDList: ['report1'],
                    transactionIDList: ['tx1'],
                    isBasicExport: true,
                    exportColumnLabels: '{}',
                    exportName: 'Basic export',
                },
                jest.fn(),
                translateForTest,
                allReportsTransactionsAndViolations,
            );

            expect(appendSpy).toHaveBeenCalledWith('reportIDList', '');
            appendSpy.mockRestore();
        });
    });

    describe('rejectMoneyRequestsOnSearch', () => {
        beforeEach(() => jest.clearAllMocks());

        const reportID = 'report1';
        const chatReportID = 'chat1';
        const baseReport: Report = {...createRandomReport(1), reportID, chatReportID, transactionCount: 2};

        function reject(allReportsTransactionsAndViolations: ReportTransactionsAndViolationsByReportID | undefined, allTransactions: OnyxCollection<Transaction> = {}) {
            return rejectMoneyRequestsOnSearch({
                personalDetailsByLogins: {},
                hash: 123,
                selectedTransactions: {tx1: {reportID}},
                comment: 'rejecting',
                allPolicies: {},
                allReports: {[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: baseReport},
                allReportNameValuePairs: {},
                currentUserAccountIDParam: 1,
                currentUserLogin: 'test@example.com',
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                getCurrencyDecimals: jest.fn(() => 2),
                allReportsTransactionsAndViolations,
                allTransactions,
                rules: undefined,
            });
        }

        it('treats a pending-delete transaction as already gone when checking if all expenses are selected', () => {
            // The report's transactionCount (2) still counts the pending-delete transaction, so without subtracting it
            // the single selected transaction would look like a partial selection instead of the full report.
            const pendingDeleteTransaction = {
                ...createRandomTransaction(2),
                transactionID: 'tx2',
                reportID,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            };
            const allReportsTransactionsAndViolations: ReportTransactionsAndViolationsByReportID = {
                [reportID]: {transactions: {[pendingDeleteTransaction.transactionID]: pendingDeleteTransaction}, violations: {}},
            };

            const urlToNavigateBack = reject(allReportsTransactionsAndViolations);

            expect(urlToNavigateBack).toBe(ROUTES.REPORT_WITH_ID.getRoute(chatReportID));
        });

        it('does not treat the selection as complete when the pending-delete transaction is unknown', () => {
            const urlToNavigateBack = reject(undefined);

            expect(urlToNavigateBack).toBeUndefined();
        });

        it('passes the selected transaction from the transaction collection to the reject', () => {
            // Given a report holding the selected transaction and one more, so only part of the report is selected
            const tx1 = {...createRandomTransaction(1), transactionID: 'tx1', reportID};
            const tx2 = {...createRandomTransaction(2), transactionID: 'tx2', reportID};
            const allTransactions = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${tx1.transactionID}`]: tx1, [`${ONYXKEYS.COLLECTION.TRANSACTION}${tx2.transactionID}`]: tx2};
            const allReportsTransactionsAndViolations: ReportTransactionsAndViolationsByReportID = {[reportID]: {transactions: allTransactions, violations: {}}};

            // When the selected transaction is rejected from Search
            reject(allReportsTransactionsAndViolations, allTransactions);

            // Then the reject gets that transaction, since a wrong lookup key would pass undefined and the reject would silently do nothing
            expect(jest.mocked(rejectMoneyRequest)).toHaveBeenCalledWith(expect.objectContaining({transactionID: 'tx1', transaction: tx1}));
        });

        it('still rejects an expense that moved here after a failed reject left it filed under its old report', () => {
            // Given an expense now on this report whose earlier failed reject keeps it filed under its old report in the index,
            // and a second expense so only part of this report is selected
            const tx1 = {...createRandomTransaction(1), transactionID: 'tx1', reportID, rejectFailedFromReportID: 'oldReport'};
            const tx2 = {...createRandomTransaction(2), transactionID: 'tx2', reportID};
            const allTransactions = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${tx1.transactionID}`]: tx1, [`${ONYXKEYS.COLLECTION.TRANSACTION}${tx2.transactionID}`]: tx2};
            const allReportsTransactionsAndViolations: ReportTransactionsAndViolationsByReportID = {
                oldReport: {transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${tx1.transactionID}`]: tx1}, violations: {}},
                [reportID]: {transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${tx2.transactionID}`]: tx2}, violations: {}},
            };

            // When the expense is rejected from Search under its current report
            reject(allReportsTransactionsAndViolations, allTransactions);

            // Then the reject still gets the expense, because the report index alone would miss it and skip the reject
            expect(jest.mocked(rejectMoneyRequest)).toHaveBeenCalledWith(expect.objectContaining({transactionID: 'tx1', transaction: tx1}));
        });

        it('still sends an expense that moved here after a failed reject in the bulk reject', () => {
            // Given a policy with scheduled submission, so rejecting every expense on the report goes through the bulk reject
            const policy: Policy = {...createRandomPolicy(1), autoReporting: true, autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY};
            const report: Report = {...baseReport, policyID: policy.id, transactionCount: 1};

            // And the report's only expense, whose earlier failed reject keeps it filed under its old report in the index
            const tx1 = {...createRandomTransaction(1), transactionID: 'tx1', reportID, rejectFailedFromReportID: 'oldReport'};
            const allTransactions = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${tx1.transactionID}`]: tx1};
            const allReportsTransactionsAndViolations: ReportTransactionsAndViolationsByReportID = {
                oldReport: {transactions: allTransactions, violations: {}},
            };

            // And the per-expense reject data, which like the real one is only built when it gets a transaction on this report
            jest.mocked(prepareRejectMoneyRequestData).mockImplementation(({transactionID, transaction}) =>
                transaction?.reportID === reportID
                    ? {
                          optimisticData: [],
                          successData: [],
                          failureData: [],
                          parameters: {transactionID, reportID, comment: 'rejecting', rejectedActionReportActionID: 'rejectedAction1', rejectedCommentReportActionID: 'rejectedComment1'},
                          urlToNavigateBack: undefined,
                      }
                    : undefined,
            );

            // When every expense on the report is rejected from Search
            rejectMoneyRequestsOnSearch({
                hash: 123,
                selectedTransactions: {tx1: {reportID}},
                comment: 'rejecting',
                allPolicies: {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy},
                allReports: {[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: report},
                allReportNameValuePairs: {},
                currentUserAccountIDParam: 1,
                currentUserLogin: 'test@example.com',
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                getCurrencyDecimals: jest.fn(() => 2),
                allReportsTransactionsAndViolations,
                allTransactions,
                rules: undefined,
                personalDetailsByLogins: {},
            });

            // Then the bulk reject still sends the expense, because the report index alone would miss it and drop its ID
            expect(jest.mocked(rejectMoneyRequest)).not.toHaveBeenCalled();
            expect(mockWrite).toHaveBeenCalledWith(
                WRITE_COMMANDS.REJECT_MONEY_REQUEST_IN_BULK,
                expect.objectContaining({
                    reportID,
                    transactionIDToRejectReportAction: JSON.stringify({
                        tx1: {rejectedActionReportActionID: 'rejectedAction1', rejectedCommentReportActionID: 'rejectedComment1'},
                    }),
                }),
                expect.anything(),
            );
        });
    });

    describe('rejectExpenseReportsOnSearch', () => {
        const mockRejectExpenseReport = jest.mocked(rejectExpenseReport);
        const comment = 'Missing receipts';
        const LIVE_REPORT_ID = 'liveReport';
        const SNAPSHOT_ONLY_REPORT_ID = 'snapshotOnlyReport';
        const liveReport: Report = {...createRandomReport(1, undefined), reportID: LIVE_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: 11, managerID: 1};

        function rejectReports(
            reportIDs: string[],
            searchData?: SearchResultDataType,
            currentSearchKey?: SearchKey,
            allReports: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}${LIVE_REPORT_ID}`]: liveReport},
        ) {
            rejectExpenseReportsOnSearch({
                hash: 123,
                currentSearchKey,
                reportIDs,
                comment,
                searchData,
                allReports,
                currentUserAccountID: 1,
                currentUserDisplayName: 'Approver',
                currentUserAvatarSource: undefined,
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
            });
        }

        it('rejects each selected report back to its submitter with the same reason', () => {
            // Given two selected reports, one the user has opened and one that only the search results hold
            const searchData: SearchResultDataType = {};
            searchData[`${ONYXKEYS.COLLECTION.REPORT}${SNAPSHOT_ONLY_REPORT_ID}`] = {reportID: SNAPSHOT_ONLY_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: 22};

            // When both reports are rejected
            rejectReports([LIVE_REPORT_ID, SNAPSHOT_ONLY_REPORT_ID], searchData);

            // Then each report gets its own reject call to its submitter, so a report the server fails to reject doesn't roll back the other
            expect(mockRejectExpenseReport.mock.calls.map(([report, targetAccountID, rejectComment]) => [report.reportID, targetAccountID, rejectComment])).toEqual([
                [LIVE_REPORT_ID, 11, comment],
                [SNAPSHOT_ONLY_REPORT_ID, 22, comment],
            ]);
        });

        it('rejects the live report rather than its search snapshot', () => {
            // Given a report whose search snapshot is older than the live report, e.g. its approver changed after the search ran
            const searchData: SearchResultDataType = {};
            searchData[`${ONYXKEYS.COLLECTION.REPORT}${LIVE_REPORT_ID}`] = {reportID: LIVE_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: 11, managerID: 99};

            // When the report is rejected
            rejectReports([LIVE_REPORT_ID], searchData);

            // Then the live values are used, so a failed reject restores the values the report really has
            const [rejectedReport] = mockRejectExpenseReport.mock.calls.at(0) ?? [];
            expect(rejectedReport).toEqual(expect.objectContaining(liveReport));
        });

        it('takes the submitter from the snapshot when an earlier reject left only part of the report in Onyx', () => {
            // Given a report the user never opened, whose earlier reject failed and left a live report with its status but without its submitter
            const searchData: SearchResultDataType = {};
            searchData[`${ONYXKEYS.COLLECTION.REPORT}${SNAPSHOT_ONLY_REPORT_ID}`] = {reportID: SNAPSHOT_ONLY_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: 22};
            const partialLiveReport = createMock<Report>({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, managerID: 1});

            // When the user rejects the report again
            rejectReports([SNAPSHOT_ONLY_REPORT_ID], searchData, undefined, {[`${ONYXKEYS.COLLECTION.REPORT}${SNAPSHOT_ONLY_REPORT_ID}`]: partialLiveReport});

            // Then the report goes back to the submitter from the snapshot instead of being skipped, and keeps the status from Onyx
            const [rejectedReport, targetAccountID] = mockRejectExpenseReport.mock.calls.at(0) ?? [];
            expect(targetAccountID).toBe(22);
            expect(rejectedReport).toEqual(expect.objectContaining({reportID: SNAPSHOT_ONLY_REPORT_ID, stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, managerID: 1}));
        });

        it('skips a report it cannot find and still rejects the others', () => {
            // Given a selection where one report is neither in Onyx nor in the search results
            const logSpy = jest.spyOn(Log, 'info');

            // When the reports are rejected
            rejectReports(['missingReport', LIVE_REPORT_ID]);

            // Then the missing report is logged and skipped, because there is no submitter to send it back to, and the other report is still rejected
            expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('[BulkRejectReports]'), false, {reportID: 'missingReport'});
            expect(mockRejectExpenseReport.mock.calls.map(([report]) => report.reportID)).toEqual([LIVE_REPORT_ID]);
            logSpy.mockRestore();
        });

        it('removes a rejected report from the Approve to-do only after the server confirms it', () => {
            // Given the user is on the Approve to-do, where a rejected report no longer waits on them

            // When a report is rejected
            rejectReports([LIVE_REPORT_ID], undefined, CONST.SEARCH.SEARCH_KEYS.APPROVE);

            // Then the row shows a loading state right away and leaves the snapshot on success, so a failed reject keeps the row with its error
            const [, , , , , , , , , additionalOnyxData] = mockRejectExpenseReport.mock.calls.at(0) ?? [];
            const loadingKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${LIVE_REPORT_ID}`;
            expect(additionalOnyxData?.optimisticData).toContainEqual({onyxMethod: Onyx.METHOD.MERGE, key: loadingKey, value: {isActionLoading: true}});
            expect(additionalOnyxData?.successData).toContainEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}123`,
                value: {data: {[`${ONYXKEYS.COLLECTION.REPORT}${LIVE_REPORT_ID}`]: null}},
            });
            expect(additionalOnyxData?.failureData).not.toContainEqual(expect.objectContaining({key: `${ONYXKEYS.COLLECTION.SNAPSHOT}123`}));
        });

        it('keeps a rejected report in the snapshot of a search that still lists it', () => {
            // Given the user is on the Reports search, which still lists a rejected report under its new status

            // When a report is rejected
            rejectReports([LIVE_REPORT_ID], undefined, CONST.SEARCH.SEARCH_KEYS.REPORTS);

            // Then nothing removes the report from the snapshot
            const [, , , , , , , , , additionalOnyxData] = mockRejectExpenseReport.mock.calls.at(0) ?? [];
            expect(additionalOnyxData?.successData).not.toContainEqual(expect.objectContaining({key: `${ONYXKEYS.COLLECTION.SNAPSHOT}123`}));
        });
    });

    describe('queueExportSearchWithTemplate', () => {
        it('sets optimistic Onyx data with state preparing and returns exportID when tracking progress', () => {
            const exportID = queueExportSearchWithTemplate(
                {
                    templateName: 'Test Template',
                    templateType: 'csv',
                    jsonQuery: '{}',
                    reportIDList: [],
                    transactionIDList: [],
                    policyID: 'policy123',
                    exportName: 'Test Template',
                },
                true,
            );

            expect(typeof exportID).toBe('string');
            expect(exportID.length).toBeGreaterThan(0);

            expect(mockWrite).toHaveBeenCalledWith(
                WRITE_COMMANDS.QUEUE_EXPORT_SEARCH_WITH_TEMPLATE,
                expect.objectContaining({exportID}),
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                expect.objectContaining({optimisticData: expect.any(Array), failureData: expect.any(Array)}),
            );

            const {optimisticData, failureData} = getWriteOptions();
            const exportDownloadUpdate = optimisticData.find((u) => u.key === `${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${exportID}`);
            expect(exportDownloadUpdate).toBeDefined();
            expect(exportDownloadUpdate?.value).toEqual({state: CONST.EXPORT_DOWNLOAD.STATE.PREPARING, exportType: CONST.EXPORT_DOWNLOAD.TYPE.CSV});

            const failureUpdate = failureData.find((u) => u.key === `${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${exportID}`);
            expect(failureUpdate).toBeDefined();
            expect(failureUpdate?.value).toEqual({state: CONST.EXPORT_DOWNLOAD.STATE.FAILED, exportType: CONST.EXPORT_DOWNLOAD.TYPE.CSV});
        });

        it('keeps the legacy request shape (no exportID, no optimistic data) when not tracking progress', () => {
            queueExportSearchWithTemplate({
                templateName: 'Test Template',
                templateType: 'csv',
                jsonQuery: '{}',
                reportIDList: [],
                transactionIDList: [],
                policyID: 'policy123',
                exportName: 'Test Template',
            });

            const finalParameters = mockWrite.mock.calls.at(-1)?.at(1);
            expect(finalParameters).not.toHaveProperty('exportID');

            const options = mockWrite.mock.calls.at(-1)?.at(2);
            expect(options).toEqual({});
        });

        it('leaves the session to the queue instead of baking an authToken into the persisted request', () => {
            // Given a template export
            // When it is queued
            queueExportSearchWithTemplate({
                templateName: 'Test Template',
                templateType: 'csv',
                jsonQuery: '{}',
                reportIDList: [],
                transactionIDList: [],
                policyID: 'policy123',
                exportName: 'Test Template',
            });

            // Then the parameters are not enhanced up front, so a reauthenticated retry sends the current token instead of a stale one
            expect(enhanceParameters).not.toHaveBeenCalledWith(WRITE_COMMANDS.QUEUE_EXPORT_SEARCH_WITH_TEMPLATE, expect.anything());
        });
    });

    describe('getExportTemplates', () => {
        const translateForTemplates = translateLocal;
        const localeCompare = (first: string, second: string) => first.localeCompare(second);
        const makeTemplate = (name: string): ExportTemplate => ({name, templateName: name, type: '', policyID: undefined, description: ''});
        const makePolicyWithOutputCurrency = (outputCurrency: string): Policy => ({...createRandomPolicy(1), outputCurrency});

        it('returns the custom templates and the default templates as separate groups, each sorted alphabetically', () => {
            const integrationsExportTemplates: ExportTemplate[] = [makeTemplate('Zebra integration'), makeTemplate('Apple integration')];
            const csvExportLayouts: Record<string, ExportTemplate> = {
                mango: makeTemplate('Mango layout'),
                banana: makeTemplate('Banana layout'),
            };

            const {customTemplates, defaultTemplates} = getExportTemplates(integrationsExportTemplates, csvExportLayouts, translateForTemplates, localeCompare);

            // Custom group (custom integrations + in-app templates) is sorted alphabetically
            expect(customTemplates.map((template) => template.name)).toEqual(['Apple integration', 'Banana layout', 'Mango layout', 'Zebra integration']);

            // Default group (expense/report level) is sorted alphabetically
            expect(defaultTemplates.map((template) => template.name)).toEqual([translateForTemplates('export.expenseLevelExport'), translateForTemplates('export.reportLevelExport')]);
        });

        it('excludes the report level export template when includeReportLevelExport is false', () => {
            const {defaultTemplates} = getExportTemplates([], {}, translateForTemplates, localeCompare, undefined, false);
            const templateNames = defaultTemplates.map((template) => template.templateName);

            expect(templateNames).toContain(CONST.REPORT.EXPORT_OPTIONS.EXPENSE_LEVEL_EXPORT);
            expect(templateNames).not.toContain(CONST.REPORT.EXPORT_OPTIONS.REPORT_LEVEL_EXPORT);
        });

        it('excludes the basic export template by default', () => {
            const {defaultTemplates} = getExportTemplates([], {}, translateForTemplates, localeCompare);
            const templateNames = defaultTemplates.map((template) => template.templateName);

            expect(templateNames).not.toContain(CONST.REPORT.EXPORT_OPTIONS.DOWNLOAD_CSV);
        });

        it('includes the basic export template in the default group (sorted alphabetically) when includeBasicExport is true', () => {
            const {defaultTemplates} = getExportTemplates([], {}, translateForTemplates, localeCompare, undefined, true, true);
            const names = defaultTemplates.map((template) => template.name);

            // Basic export is sorted alphabetically alongside the other default templates, not pinned to the bottom
            expect(names).toEqual(
                [translateForTemplates('export.expenseLevelExport'), translateForTemplates('export.reportLevelExport'), translateForTemplates('export.basicExport')].sort(localeCompare),
            );
        });

        it('includes the Canadian Multiple Tax Export template when the policy outputs in CAD', () => {
            const {defaultTemplates} = getExportTemplates([], {}, translateForTemplates, localeCompare, makePolicyWithOutputCurrency(CONST.CURRENCY.CAD));

            expect(defaultTemplates.map((template) => template.templateName)).toContain(CONST.REPORT.EXPORT_OPTIONS.MULTIPLE_TAX_EXPORT);
        });

        it('excludes the Canadian Multiple Tax Export template when the policy outputs in another currency', () => {
            const {defaultTemplates} = getExportTemplates([], {}, translateForTemplates, localeCompare, makePolicyWithOutputCurrency(CONST.CURRENCY.USD));

            expect(defaultTemplates.map((template) => template.templateName)).not.toContain(CONST.REPORT.EXPORT_OPTIONS.MULTIPLE_TAX_EXPORT);
        });

        it('includes the Canadian Multiple Tax Export template when includeMultipleTaxExport is true without a policy', () => {
            const {defaultTemplates} = getExportTemplates([], {}, translateForTemplates, localeCompare, undefined, true, false, true);

            expect(defaultTemplates.map((template) => template.templateName)).toContain(CONST.REPORT.EXPORT_OPTIONS.MULTIPLE_TAX_EXPORT);
        });

        it('excludes the Canadian Multiple Tax Export template when includeMultipleTaxExport is false for a CAD policy', () => {
            const {defaultTemplates} = getExportTemplates([], {}, translateForTemplates, localeCompare, makePolicyWithOutputCurrency(CONST.CURRENCY.CAD), true, false, false);

            expect(defaultTemplates.map((template) => template.templateName)).not.toContain(CONST.REPORT.EXPORT_OPTIONS.MULTIPLE_TAX_EXPORT);
        });

        it('includes the Reconciliation - All Expenses template when the user is a workspace admin of a policy with company cards enabled', () => {
            const {defaultTemplates} = getExportTemplates([], {}, translateForTemplates, localeCompare, {
                ...createRandomPolicy(1),
                role: CONST.POLICY.ROLE.ADMIN,
                areCompanyCardsEnabled: true,
            });

            expect(defaultTemplates.map((template) => template.templateName)).toContain(CONST.REPORT.EXPORT_OPTIONS.RECONCILIATION_ALL_EXPENSES);
        });

        it('includes the Reconciliation - All Expenses template when the user is a card admin of a policy with the Expensify Card enabled', () => {
            const {defaultTemplates} = getExportTemplates([], {}, translateForTemplates, localeCompare, {
                ...createRandomPolicy(1),
                role: CONST.POLICY.ROLE.CARD_ADMIN,
                areExpensifyCardsEnabled: true,
            });

            expect(defaultTemplates.map((template) => template.templateName)).toContain(CONST.REPORT.EXPORT_OPTIONS.RECONCILIATION_ALL_EXPENSES);
        });

        it('excludes the Reconciliation - All Expenses template when the user is a workspace member', () => {
            const {defaultTemplates} = getExportTemplates([], {}, translateForTemplates, localeCompare, {
                ...createRandomPolicy(1),
                role: CONST.POLICY.ROLE.USER,
                areCompanyCardsEnabled: true,
            });

            expect(defaultTemplates.map((template) => template.templateName)).not.toContain(CONST.REPORT.EXPORT_OPTIONS.RECONCILIATION_ALL_EXPENSES);
        });

        it('excludes the Reconciliation - All Expenses template when the admin policy has no card product enabled', () => {
            const {defaultTemplates} = getExportTemplates([], {}, translateForTemplates, localeCompare, {
                ...createRandomPolicy(1),
                role: CONST.POLICY.ROLE.ADMIN,
                areCompanyCardsEnabled: false,
                areExpensifyCardsEnabled: false,
            });

            expect(defaultTemplates.map((template) => template.templateName)).not.toContain(CONST.REPORT.EXPORT_OPTIONS.RECONCILIATION_ALL_EXPENSES);
        });

        it('includes the Reconciliation - All Expenses template when includeReconciliationAllExpenses is true without a policy', () => {
            const {defaultTemplates} = getExportTemplates([], {}, translateForTemplates, localeCompare, undefined, true, false, false, true);

            expect(defaultTemplates.map((template) => template.templateName)).toContain(CONST.REPORT.EXPORT_OPTIONS.RECONCILIATION_ALL_EXPENSES);
        });

        it('excludes the Reconciliation - All Expenses template when includeReconciliationAllExpenses is false for an admin policy', () => {
            const {defaultTemplates} = getExportTemplates(
                [],
                {},
                translateForTemplates,
                localeCompare,
                {...createRandomPolicy(1), role: CONST.POLICY.ROLE.ADMIN, areCompanyCardsEnabled: true},
                true,
                false,
                false,
                false,
            );

            expect(defaultTemplates.map((template) => template.templateName)).not.toContain(CONST.REPORT.EXPORT_OPTIONS.RECONCILIATION_ALL_EXPENSES);
        });
    });

    describe('getFooterConvertedAmounts', () => {
        it('does not call API.read when the target currency is empty', () => {
            getFooterConvertedAmounts({queryJSON: getQueryJSON(), searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES as SearchKey, targetCurrency: ''});

            expect(mockRead).not.toHaveBeenCalled();
        });

        it('requests the whole-search conversion when no transaction or report IDs are given', () => {
            getFooterConvertedAmounts({queryJSON: getQueryJSON(), searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES as SearchKey, targetCurrency: 'EUR'});

            expect(mockRead).toHaveBeenCalledWith(
                READ_COMMANDS.GET_TRANSACTIONS_CONVERTED_AMOUNT,
                expect.objectContaining({targetCurrency: 'EUR'}),
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                expect.objectContaining({optimisticData: expect.any(Array), failureData: expect.any(Array)}),
            );

            const params = mockRead.mock.calls.at(-1)?.at(1);
            expect(params).not.toHaveProperty('transactionIDList');
            expect(params).not.toHaveProperty('reportIDList');
        });

        it('scopes the request to the given transaction and report IDs', () => {
            getFooterConvertedAmounts({
                queryJSON: getQueryJSON(),
                searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES as SearchKey,
                targetCurrency: 'EUR',
                transactionIDList: '1,2',
                reportIDList: '3,4',
            });

            expect(mockRead).toHaveBeenCalledWith(
                READ_COMMANDS.GET_TRANSACTIONS_CONVERTED_AMOUNT,
                expect.objectContaining({transactionIDList: '1,2', reportIDList: '3,4'}),
                expect.anything(),
            );
        });

        it('optimistically stamps the sources and clears any prior failure of what it converts', () => {
            const sources = {transactions: {transaction1: {USD: 42.5}}};

            getFooterConvertedAmounts({queryJSON: getQueryJSON(), searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES as SearchKey, targetCurrency: 'EUR', sources});

            const {optimisticData} = getReadOptions();
            const conversionUpdate = optimisticData.find((update) => update.key === ONYXKEYS.SEARCH_FOOTER_CONVERSION);
            expect(conversionUpdate).toBeDefined();
            expect(conversionUpdate?.value).toEqual({sources, failedTransactions: {transaction1: {EUR: null}}});
        });

        it('clears the total of a query it tracks, and the failure recorded for that query, until the request answers', () => {
            // Given an answer and a failure cached for a query's own total, as the union of the violation groups the footer shows has
            const queryJSON = getQueryJSON();

            // When that query's total is asked for again
            getFooterConvertedAmounts({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, targetCurrency: 'EUR', shouldTrackQueryTotal: true});

            // Then both are cleared, so neither an earlier answer nor an earlier failure stands in for this request while it is in flight
            const {optimisticData} = getReadOptions();
            const conversionUpdate = optimisticData.find((update) => update.key === ONYXKEYS.SEARCH_FOOTER_CONVERSION);
            expect(conversionUpdate?.value).toEqual({
                searchTotals: {[queryJSON.hash]: {EUR: null}},
                failedSearchTotals: {[queryJSON.hash]: {EUR: null}},
            });
        });

        it('records the failure of a query it tracks under the query own hash', () => {
            // Given a request for a query's own total
            const queryJSON = getQueryJSON();

            // When the request is sent
            getFooterConvertedAmounts({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, targetCurrency: 'EUR', shouldTrackQueryTotal: true});

            // Then a failure is kept under the query's hash as well, where a later request for another query in the currency can't clear it
            const {failureData} = getReadOptions();
            const conversionUpdate = failureData.find((update) => update.key === ONYXKEYS.SEARCH_FOOTER_CONVERSION);
            expect(conversionUpdate?.value).toEqual({failedSearchTotals: {[queryJSON.hash]: {EUR: true}}});
        });

        it('records the failure of each transaction it converts under the transaction, and clears it when the transaction is asked for again', () => {
            // Given a request converting two transactions by ID, stamping each one it sends
            getFooterConvertedAmounts({
                queryJSON: getQueryJSON(),
                searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                targetCurrency: 'EUR',
                transactionIDList: 'transactionA,transactionB',
                sources: {transactions: {transactionA: {EUR: -100}, transactionB: {EUR: -200}}},
            });

            // When the request's data is read
            const {optimisticData, failureData} = getReadOptions();
            const optimisticUpdate = optimisticData.find((update) => update.key === ONYXKEYS.SEARCH_FOOTER_CONVERSION);
            const failureUpdate = failureData.find((update) => update.key === ONYXKEYS.SEARCH_FOOTER_CONVERSION);

            // Then each transaction's failure is cleared when the request starts and recorded if it fails, where a request for something else can't clear it
            expect(optimisticUpdate?.value).toEqual(expect.objectContaining({failedTransactions: {transactionA: {EUR: null}, transactionB: {EUR: null}}}));
            expect(failureUpdate?.value).toEqual(expect.objectContaining({failedTransactions: {transactionA: {EUR: true}, transactionB: {EUR: true}}}));
        });

        it('records the failure of each report it converts under the report, and clears it when the report is asked for again', () => {
            // Given a request converting two reports by ID, stamping each one it sends
            getFooterConvertedAmounts({
                queryJSON: getQueryJSON(),
                searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                targetCurrency: 'EUR',
                reportIDList: 'reportA,reportB',
                sources: {reports: {reportA: {EUR: -100}, reportB: {EUR: -200}}},
            });

            // When the request's data is read
            const {optimisticData, failureData} = getReadOptions();
            const optimisticUpdate = optimisticData.find((update) => update.key === ONYXKEYS.SEARCH_FOOTER_CONVERSION);
            const failureUpdate = failureData.find((update) => update.key === ONYXKEYS.SEARCH_FOOTER_CONVERSION);

            // Then each report's failure is cleared when the request starts and recorded if it fails, where a request for something else can't clear it
            expect(optimisticUpdate?.value).toEqual(expect.objectContaining({failedReports: {reportA: {EUR: null}, reportB: {EUR: null}}}));
            expect(failureUpdate?.value).toEqual(expect.objectContaining({failedReports: {reportA: {EUR: true}, reportB: {EUR: true}}}));
        });

        it('records the failure of each group it stamps under the group', () => {
            // Given a grouped request, which converts every group of the query and stamps the groups it converts
            const groupA = `${CONST.SEARCH.GROUP_PREFIX}a`;
            const groupB = `${CONST.SEARCH.GROUP_PREFIX}b`;
            getFooterConvertedAmounts({
                queryJSON: getQueryJSON(),
                searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                targetCurrency: 'EUR',
                sources: {groups: {[groupA]: {EUR: -500}, [groupB]: {EUR: -300}}},
            });

            // When the request's data is read
            const {optimisticData, failureData} = getReadOptions();
            const optimisticUpdate = optimisticData.find((update) => update.key === ONYXKEYS.SEARCH_FOOTER_CONVERSION);
            const failureUpdate = failureData.find((update) => update.key === ONYXKEYS.SEARCH_FOOTER_CONVERSION);

            // Then each stamped group's failure is cleared when the request starts and recorded if it fails, where a request for something else can't clear it
            expect(optimisticUpdate?.value).toEqual(expect.objectContaining({failedGroups: {[groupA]: {EUR: null}, [groupB]: {EUR: null}}}));
            expect(failureUpdate?.value).toEqual(expect.objectContaining({failedGroups: {[groupA]: {EUR: true}, [groupB]: {EUR: true}}}));
        });
    });

    describe('openSearchPage', () => {
        it('does not persist a completion flag that a failed request could strand', () => {
            // Given the Search page needs its bank account and workspace data
            // When it asks for that data without a stale error to clear
            openSearch({includePartiallySetupBankAccounts: false, includeLockedBankAccounts: false});

            // Then only a success marks data fresh; a failure lets card tabs use cached data without preventing a retry
            expect(mockRead).toHaveBeenCalledWith(
                READ_COMMANDS.OPEN_SEARCH_PAGE,
                {includePartiallySetupBankAccounts: false, includeLockedBankAccounts: false},
                {
                    successData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA, value: true}],
                    failureData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA, value: false}],
                },
            );
        });

        it('marks Search data stale when a later refresh fails', () => {
            // Given data that already loaded once, so the fresh flag is set
            // When a refresh, such as the one after reconnecting, asks for the data again
            openSearch();

            // Then the failure marks the data stale so the next focus retries
            expect(mockRead).toHaveBeenCalledWith(
                READ_COMMANDS.OPEN_SEARCH_PAGE,
                expect.anything(),
                expect.objectContaining({failureData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA, value: false}]}),
            );
        });

        it('marks the data fresh after a request that also clears a stale error', () => {
            // Given a snapshot left errored by an earlier session
            const hashWithStaleError = 123;

            // When the Search page asks for its data and clears that error
            openSearch(undefined, hashWithStaleError);

            // Then a success also marks the data fresh, so later focuses don't download it again
            expect(mockRead).toHaveBeenCalledWith(
                READ_COMMANDS.OPEN_SEARCH_PAGE,
                {includePartiallySetupBankAccounts: true, includeLockedBankAccounts: true},
                expect.objectContaining({successData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA, value: true}]}),
            );
        });
    });

    describe('getChatReportWithFallback', () => {
        const loadedChatReport = {reportID: 'chat1', policyID: 'policyA', type: CONST.REPORT.TYPE.CHAT} as Report;

        it('returns the loaded chat report when it is available', () => {
            expect(getChatReportWithFallback(loadedChatReport, 'chat2', 'policyB')).toEqual({chatReport: loadedChatReport, isFallbackChatReport: false});
        });

        it('builds a fallback chat report from the known IDs when the chat is not loaded', () => {
            expect(getChatReportWithFallback(undefined, 'chat2', 'policyB')).toEqual({chatReport: {reportID: 'chat2', policyID: 'policyB'}, isFallbackChatReport: true});
        });

        it('returns no chat report when the chat is not loaded and there is no fallback chatReportID', () => {
            expect(getChatReportWithFallback(undefined, undefined, 'policyB')).toEqual({chatReport: undefined, isFallbackChatReport: false});
        });
    });
});

describe('getPayOption', () => {
    function makeSelectedReport(reportID: string, canPay: boolean): SelectedReports {
        return {
            reportID,
            policyID: 'policy1',
            chatReportID: 'chat1',
            total: 100,
            action: canPay ? CONST.SEARCH.ACTION_TYPES.PAY : CONST.SEARCH.ACTION_TYPES.VIEW,
            canPay,
            canApprove: false,
            canSubmit: false,
            canChangeApprover: false,
            canReject: false,
        };
    }

    function getShouldEnableBulkPayOption(selectedReports: SelectedReports[]) {
        return getPayOption(
            selectedReports,
            {},
            undefined,
            selectedReports.map((report) => report.reportID).filter((reportID) => reportID !== undefined),
            undefined,
        ).shouldEnableBulkPayOption;
    }

    it('enables bulk pay when every selected report is payable', () => {
        expect(getShouldEnableBulkPayOption([makeSelectedReport('1', true), makeSelectedReport('2', true)])).toBe(true);
    });

    it('disables bulk pay when only some of the selected reports are payable', () => {
        // Given a selection mixing two payable reports with one the viewer cannot pay (it only offers View)

        // When the bulk pay eligibility is computed
        const shouldEnableBulkPayOption = getShouldEnableBulkPayOption([makeSelectedReport('1', true), makeSelectedReport('2', true), makeSelectedReport('3', false)]);

        // Then bulk pay is disabled, the same way Approve needs every selected report to be approvable
        expect(shouldEnableBulkPayOption).toBe(false);
    });

    it('disables bulk pay when no selected report is payable', () => {
        expect(getShouldEnableBulkPayOption([makeSelectedReport('1', false), makeSelectedReport('2', false)])).toBe(false);
    });

    it('keeps transaction selections all-or-nothing', () => {
        // Given a transaction-level selection where one transaction cannot be paid
        function makeSelectedTransaction(reportID: string, action: SelectedTransactions[string]['action']): SelectedTransactions[string] {
            return {
                isSelected: true,
                canReject: false,
                canHold: false,
                canSplit: false,
                hasBeenSplit: false,
                isHeld: false,
                canUnhold: false,
                action,
                reportID,
                policyID: 'policy1',
                amount: 100,
                displayAmount: 100,
                currency: 'USD',
                isFromOneTransactionReport: false,
            };
        }
        const selectedTransactions: SelectedTransactions = {
            tx1: makeSelectedTransaction('1', CONST.SEARCH.ACTION_TYPES.PAY),
            tx2: makeSelectedTransaction('2', CONST.SEARCH.ACTION_TYPES.VIEW),
        };

        // When the bulk pay eligibility is computed

        // Then bulk pay is unavailable
        expect(getPayOption([], selectedTransactions, undefined, [], undefined).shouldEnableBulkPayOption).toBe(false);
    });

    it('enables bulk pay when a payable report is not loaded into Onyx but the selection knows its type', async () => {
        // Given a whole-page selection of two payable expense reports where only the first has ever been opened, so
        // only it exists in the Onyx report collection. Selecting a page routinely mixes opened and unopened reports.
        Onyx.init({keys: ONYXKEYS});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1', type: CONST.REPORT.TYPE.EXPENSE});
        await waitForBatchedUpdates();

        const selectedReports = [
            {...makeSelectedReport('1', true), type: CONST.REPORT.TYPE.EXPENSE},
            {...makeSelectedReport('2', true), type: CONST.REPORT.TYPE.EXPENSE},
        ];

        // When the bulk pay eligibility is computed
        const shouldEnableBulkPayOption = getShouldEnableBulkPayOption(selectedReports);

        // Then bulk pay is enabled, because the report type comes from the search snapshot carried on the selection
        // rather than from live Onyx, which reports undefined for the report the viewer has never opened
        expect(shouldEnableBulkPayOption).toBe(true);

        await Onyx.clear();
    });

    it('disables bulk pay when the payable reports are of different types', async () => {
        // Given payable reports mixing an expense report with an IOU report. Bulk pay resolves one payment method
        // for the whole group, so mixed types genuinely cannot be paid together.
        Onyx.init({keys: ONYXKEYS});
        await Onyx.clear();

        const selectedReports = [
            {...makeSelectedReport('1', true), type: CONST.REPORT.TYPE.EXPENSE},
            {...makeSelectedReport('2', true), type: CONST.REPORT.TYPE.IOU},
        ];

        // When the bulk pay eligibility is computed

        // Then bulk pay stays disabled — scoping the type lookup to the snapshot must not drop the check itself
        expect(getShouldEnableBulkPayOption(selectedReports)).toBe(false);
    });

    describe('with transactions selected next to reports', () => {
        function makeSelectedTransaction(reportID: string | undefined, action: SelectedTransactions[string]['action']): SelectedTransactions[string] {
            return {
                isSelected: true,
                canReject: false,
                canHold: false,
                canSplit: false,
                hasBeenSplit: false,
                isHeld: false,
                canUnhold: false,
                action,
                reportID,
                policyID: 'policy1',
                amount: 100,
                displayAmount: 100,
                currency: 'USD',
                isFromOneTransactionReport: false,
            };
        }

        it('ignores transactions that cannot be paid when they belong to a selected report', () => {
            // Given two payable reports and an expense that cannot be paid inside one of them, so the report selection already covers it
            const selectedReports = [makeSelectedReport('1', true), makeSelectedReport('2', true)];
            const selectedTransactions: SelectedTransactions = {
                tx1: makeSelectedTransaction('2', CONST.SEARCH.ACTION_TYPES.VIEW),
            };

            // When the bulk pay eligibility is computed
            const {shouldEnableBulkPayOption} = getPayOption(selectedReports, selectedTransactions, undefined, ['1', '2'], undefined);

            // Then bulk pay stays enabled, because only expenses outside the selected reports have to be payable on their own
            expect(shouldEnableBulkPayOption).toBe(true);
        });

        it('disables bulk pay when a transaction that cannot be paid belongs to a report that is not selected', () => {
            // Given a payable report plus an expense from another report and an expense without a report, neither of which can be paid
            const selectedReports = [makeSelectedReport('1', true)];
            const selectedTransactions: SelectedTransactions = {
                tx1: makeSelectedTransaction('3', CONST.SEARCH.ACTION_TYPES.VIEW),
                tx2: makeSelectedTransaction(undefined, CONST.SEARCH.ACTION_TYPES.VIEW),
            };

            // When the bulk pay eligibility is computed
            const {shouldEnableBulkPayOption} = getPayOption(selectedReports, selectedTransactions, undefined, ['1'], undefined);

            // Then bulk pay is disabled by the expense from report 3, while the expense without a report is not checked at all
            expect(shouldEnableBulkPayOption).toBe(false);
        });

        it('enables bulk pay when every transaction outside the selected reports is payable', () => {
            // Given a payable report plus payable expenses from another report, and an expense without a report that cannot be paid, which is never checked
            const selectedReports = [makeSelectedReport('1', true)];
            const selectedTransactions: SelectedTransactions = {
                tx1: makeSelectedTransaction('3', CONST.SEARCH.ACTION_TYPES.PAY),
                tx2: makeSelectedTransaction('3', CONST.SEARCH.ACTION_TYPES.PAY),
                tx3: makeSelectedTransaction(undefined, CONST.SEARCH.ACTION_TYPES.VIEW),
            };

            // When the bulk pay eligibility is computed
            const {shouldEnableBulkPayOption} = getPayOption(selectedReports, selectedTransactions, undefined, ['1'], undefined);

            // Then bulk pay is enabled
            expect(shouldEnableBulkPayOption).toBe(true);
        });
    });

    describe('openSearchTagFiltersPage', () => {
        beforeEach(async () => {
            Onyx.init({keys: ONYXKEYS});
            await Onyx.clear();
        });

        it('writes first-page tag results to scoped resultsKey for a non-empty search query', async () => {
            const policyIDs = 'policy-1';
            const tags: SearchTagFilterItem[] = [{tagName: 'Marketing', tagListName: 'Department'}];
            mockMakeRequestWithSideEffects.mockResolvedValueOnce(
                createMock<Response<never> & OpenSearchTagFiltersPageResponse>({
                    hasMore: false,
                    nextCursor: '',
                    tags,
                }),
            );

            await openSearchTagFiltersPage(
                {
                    searchQuery: 'Market',
                    limit: CONST.SEARCH.TAG_FILTER_PAGE_SIZE,
                    cursor: '',
                    policyIDs,
                },
                true,
            );

            await waitForBatchedUpdates();

            const resultsKey: `${typeof ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_TAG_FILTERS_RESULTS}${string}` = `${ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_TAG_FILTERS_RESULTS}${policyIDs}`;
            let storedResults: SearchTagFilterItem[] | null = null;
            const connection = Onyx.connect({
                key: resultsKey,
                callback: (val) => {
                    storedResults = val ?? null;
                },
            });
            await waitForBatchedUpdates();
            connection.unsubscribe();

            expect(storedResults).toEqual(tags);
        });

        it('appends next-page tag results to existing results when cursor is provided', async () => {
            const policyIDs = 'policy-1';
            const existingTags: SearchTagFilterItem[] = [{tagName: 'Tag1', tagListName: 'Department'}];
            const nextTags: SearchTagFilterItem[] = [{tagName: 'Tag2', tagListName: 'Department'}];
            mockMakeRequestWithSideEffects.mockResolvedValueOnce(
                createMock<Response<never> & OpenSearchTagFiltersPageResponse>({
                    hasMore: false,
                    nextCursor: '',
                    tags: nextTags,
                }),
            );

            await openSearchTagFiltersPage(
                {
                    searchQuery: 'Tag',
                    limit: CONST.SEARCH.TAG_FILTER_PAGE_SIZE,
                    cursor: 'cursor-1',
                    policyIDs,
                },
                false,
                existingTags,
            );

            await waitForBatchedUpdates();

            const resultsKey: `${typeof ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_TAG_FILTERS_RESULTS}${string}` = `${ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_TAG_FILTERS_RESULTS}${policyIDs}`;
            let storedResults: SearchTagFilterItem[] | null = null;
            const connection = Onyx.connect({
                key: resultsKey,
                callback: (val) => {
                    storedResults = val ?? null;
                },
            });
            await waitForBatchedUpdates();
            connection.unsubscribe();

            expect(storedResults).toEqual([...existingTags, ...nextTags]);
        });
    });

    describe('setSearchUserFiltersState', () => {
        it('stores user filter lookup state under the policy scope key or all when unscoped', async () => {
            // Given a workspace-scoped state and an unscoped state
            const scopedState: SearchUserFiltersState = {
                hasLoadedBase: true,
                hasMore: true,
                nextCursor: '50',
                scopedLogins: ['removed@example.com'],
            };
            const unscopedState: SearchUserFiltersState = {
                hasLoadedBase: true,
                hasMore: false,
                nextCursor: '',
            };

            // When setSearchUserFiltersState is called for both scopes
            setSearchUserFiltersState('policy-1', scopedState);
            setSearchUserFiltersState('', unscopedState);
            await waitForBatchedUpdates();

            // Then each state is saved under its RAM-only Onyx collection key
            let storedScoped: SearchUserFiltersState | undefined;
            let storedUnscoped: SearchUserFiltersState | undefined;
            const scopedConnection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_USER_FILTERS_STATE}policy-1`,
                callback: (val) => {
                    storedScoped = val;
                },
            });
            const unscopedConnection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_USER_FILTERS_STATE}all`,
                callback: (val) => {
                    storedUnscoped = val;
                },
            });
            await waitForBatchedUpdates();
            scopedConnection.unsubscribe();
            unscopedConnection.unsubscribe();

            expect(storedScoped).toEqual(scopedState);
            expect(storedUnscoped).toEqual(unscopedState);
        });
    });

    describe('openSearchUserFiltersPage', () => {
        it('returns pagination and logins when the server responds with jsonCode 200', async () => {
            // Given a successful OpenSearchUserFiltersPage response with personal details updates
            const accountID = 101;
            const response: Response<typeof ONYXKEYS.PERSONAL_DETAILS_LIST> & OpenSearchUserFiltersPageResponse = {
                jsonCode: CONST.JSON_CODE.SUCCESS,
                hasMore: true,
                nextCursor: '50',
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        value: {
                            [accountID]: {accountID, login: 'removed@example.com'},
                        },
                    },
                ],
            };
            mockMakeRequestWithSideEffects.mockResolvedValueOnce(response);

            // When openSearchUserFiltersPage is called
            const result = await openSearchUserFiltersPage({searchQuery: '', cursor: '', limit: CONST.SEARCH.USER_FILTER_PAGE_SIZE, policyIDs: 'policy-1'}, true);

            // Then pagination metadata and extracted logins are returned
            expect(result).toEqual({
                hasMore: true,
                nextCursor: '50',
                logins: ['removed@example.com'],
            });
        });

        it('rejects when the request resolves with a non-success jsonCode or undefined response', async () => {
            // Given Reauthentication resolves a network failure with UNABLE_TO_RETRY
            mockMakeRequestWithSideEffects.mockResolvedValueOnce(
                createMock<Response<never>>({
                    jsonCode: CONST.JSON_CODE.UNABLE_TO_RETRY,
                }),
            );

            // When openSearchUserFiltersPage is called
            // Then the promise rejects instead of returning an empty page
            await expect(openSearchUserFiltersPage({searchQuery: '', cursor: '', limit: CONST.SEARCH.USER_FILTER_PAGE_SIZE, policyIDs: 'policy-1'}, true)).rejects.toThrow(
                'Failed to load search user filters',
            );

            // Given an undefined response
            mockMakeRequestWithSideEffects.mockResolvedValueOnce(undefined);

            // Then the promise also rejects
            await expect(openSearchUserFiltersPage({searchQuery: '', cursor: '', limit: CONST.SEARCH.USER_FILTER_PAGE_SIZE}, true)).rejects.toThrow('Failed to load search user filters');
        });
    });
});

describe('setReportDataFromSearchResults', () => {
    const reportID = '5550001';
    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
    const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;

    function buildSearchData(
        transactionCount: number,
        loadedTransactionCount = transactionCount,
    ): {data: SearchResultDataType; transactionKeys: Array<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`>} {
        const transactions = Array.from({length: loadedTransactionCount}, (_, index) => ({
            ...createRandomTransaction(index),
            transactionID: `55500${index}`,
            reportID,
            declined: false,
        }));
        const transactionKeys = transactions.map((transaction) => `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const);
        const data = createMock<SearchResultDataType>({
            [reportKey]: {...createRandomReport(Number(reportID), undefined), reportID, transactionCount},
            [reportActionsKey]: {iou1: {reportActionID: 'iou1', actionName: CONST.REPORT.ACTIONS.TYPE.IOU, created: '2026-12-01 00:00:00'}},
            ...Object.fromEntries(transactions.map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction])),
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}555000`]: [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}],
            [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`]: {private_isArchived: '2026-12-01 00:00:00'},
        });
        return {data, transactionKeys};
    }

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('copies the report, its actions, its expenses and their violations when the results hold all of its expenses', async () => {
        // Given search results that hold a report with all three of its expenses
        const {data, transactionKeys} = buildSearchData(3);

        // When the report is opened before OpenReport has answered
        setReportDataFromSearchResults(reportID, data, transactionKeys);
        await waitForBatchedUpdates();

        // Then the report shows its expenses from the results right away
        expect(await getOnyxValue(reportKey)).toEqual(expect.objectContaining({reportID, transactionCount: 3}));
        expect(await getOnyxValue(reportActionsKey)).toEqual(expect.objectContaining({iou1: expect.objectContaining({reportActionID: 'iou1'})}));
        for (const transactionKey of transactionKeys) {
            const transaction = await getOnyxValue(transactionKey);
            expect(transaction).toEqual(expect.objectContaining({reportID}));
            // And the fields that only exist in search results are not stored on the expense
            expect(transaction).not.toHaveProperty('declined');
        }
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}555000`)).toEqual([expect.objectContaining({name: CONST.VIOLATIONS.MISSING_CATEGORY})]);
        // And whether the report is archived, which decides some of its actions
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`)).toEqual(expect.objectContaining({private_isArchived: '2026-12-01 00:00:00'}));
    });

    it.each([1, 2])('copies nothing for a report with %s expense(s), which keeps its current loading', async (transactionCount) => {
        // Given search results for a report with one expense, which opens as that expense, or two, for which the page calls OpenReport twice
        const {data, transactionKeys} = buildSearchData(transactionCount);

        // When the report is opened
        setReportDataFromSearchResults(reportID, data, transactionKeys);
        await waitForBatchedUpdates();

        // Then the report still waits for OpenReport, as before
        expect(await getOnyxValue(reportKey)).toBeUndefined();
    });

    it('copies nothing when the results hold only a part of the expenses', async () => {
        // Given a report with four expenses, of which the results hold three
        const {data, transactionKeys} = buildSearchData(4, 3);

        // When the report is opened
        setReportDataFromSearchResults(reportID, data, transactionKeys);
        await waitForBatchedUpdates();

        // Then nothing is copied, since three expenses would contradict the total of the report
        expect(await getOnyxValue(reportKey)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}555000`)).toBeUndefined();
    });

    it('copies nothing when the results do not hold the actions of the report', async () => {
        // Given results that hold the report and its expenses but not its actions
        const {data, transactionKeys} = buildSearchData(3);
        const dataWithoutActions = createMock<SearchResultDataType>({...data, [reportActionsKey]: undefined});

        // When the report is opened
        setReportDataFromSearchResults(reportID, dataWithoutActions, transactionKeys);
        await waitForBatchedUpdates();

        // Then nothing is copied, since the expenses could not be shown without their actions
        expect(await getOnyxValue(reportKey)).toBeUndefined();
    });

    it('copies nothing when the report does not say how many expenses it has', async () => {
        // Given results whose report has no expense count, so a list that holds only a part of the expenses cannot be told apart
        const {data, transactionKeys} = buildSearchData(3);
        const dataWithoutCount = createMock<SearchResultDataType>({...data, [reportKey]: {...data[reportKey], transactionCount: undefined}});

        // When the report is opened
        setReportDataFromSearchResults(reportID, dataWithoutCount, transactionKeys);
        await waitForBatchedUpdates();

        // Then nothing is copied, and the report waits for OpenReport as before
        expect(await getOnyxValue(reportKey)).toBeUndefined();
    });
});
