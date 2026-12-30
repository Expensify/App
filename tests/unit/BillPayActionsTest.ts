import {clearBillPaymentError, createBill, payBill} from '@libs/actions/BillPay';
import {getSearchPayOnyxData} from '@libs/actions/Search';
import {write} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {translate} from '@libs/Localize';
import type * as SearchQueryUtils from '@libs/SearchQueryUtils';
import {buildSearchQueryJSON, getCurrentSearchQueryJSON} from '@libs/SearchQueryUtils';
import {getSections, isSearchPending} from '@libs/SearchUIUtils';
import playSound, {SOUNDS} from '@libs/Sound';
import {generateAccountID} from '@libs/UserUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import {getOnyxData, getRequiredOnyxUpdate, getRequiredWriteCall} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/API');
jest.mock('@libs/SearchQueryUtils', () => ({
    ...jest.requireActual<typeof SearchQueryUtils>('@libs/SearchQueryUtils'),
    getCurrentSearchQueryJSON: jest.fn(),
}));
jest.mock('@libs/Sound', () => ({
    __esModule: true,
    default: jest.fn(),
    SOUNDS: {SUCCESS: 'success'},
}));

const getCurrencyDecimals = () => 2;

// Fixes the key of the error that a failed request adds, so the test can compare the whole error.
const ERROR_KEY = 1;

describe('Bill Pay actions', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS, snapshotMergeKeys: CONST.SNAPSHOT_MERGE_KEYS});
        await IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('creates a bill with CreateBill and shows it right away', () => {
        // Given the details of a vendor's invoice for the technical contact of the user's domain
        const billInput = {
            domain: 'receiver.com',
            submitterEmail: 'vendor@vendor.com',
            merchant: 'Office chairs',
            amount: 12500,
            currency: CONST.CURRENCY.USD,
            date: '2026-12-01',
            receiverAccountID: 99,
        };

        // When the user creates the bill
        const getMicrosecondsSpy = jest.spyOn(DateUtils, 'getMicroseconds').mockReturnValue(ERROR_KEY);
        const reportID = createBill(billInput);
        getMicrosecondsSpy.mockRestore();

        // Then CreateBill gets the invoice details and both optimistic report IDs, so a retry reuses the same bill and invoice
        const [, params, onyxData] = getRequiredWriteCall(jest.mocked(write).mock.calls, 0);
        expect(jest.mocked(write).mock.calls.at(0)?.at(0)).toBe(WRITE_COMMANDS.CREATE_BILL);
        expect(params).toEqual({
            domain: 'receiver.com',
            submitterEmail: 'vendor@vendor.com',
            merchant: 'Office chairs',
            amount: 12500,
            currency: CONST.CURRENCY.USD,
            date: '2026-12-01',
            reportID,
            invoiceReportID: params.invoiceReportID,
        });
        expect(typeof params.invoiceReportID).toBe('string');
        expect(params.invoiceReportID).not.toBe(reportID);

        // And the bill shows right away as a submitted bill for the technical contact, with the amount owed as a negative total
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
        expect(getRequiredOnyxUpdate(onyxData, 'optimisticData', reportKey, Onyx.METHOD.MERGE, true).value).toEqual(
            expect.objectContaining({
                reportID,
                type: CONST.REPORT.TYPE.BILL,
                ownerAccountID: 99,
                managerID: 99,
                total: -12500,
                currency: CONST.CURRENCY.USD,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                pendingFields: {
                    createReport: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            }),
        );

        // And the pending state clears when the request succeeds
        expect(getRequiredOnyxUpdate(onyxData, 'successData', reportKey, Onyx.METHOD.MERGE, true).value).toEqual({pendingFields: {createReport: null}});

        // And a failed request leaves an error on the bill, so the user knows that it was not created
        expect(getRequiredOnyxUpdate(onyxData, 'failureData', reportKey, Onyx.METHOD.MERGE, true).value).toEqual({
            pendingFields: {createReport: null},
            errorFields: {
                createReport: getMicroSecondOnyxErrorWithTranslationKey('billPay.createFailed', ERROR_KEY),
            },
        });
    });

    it('sends the optional PDF attachment to Bill_Create when provided', () => {
        // Given invoice details and a PDF file to attach to the new bill
        const pdfFile = {
            name: 'vendor-invoice.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///tmp/vendor-invoice.pdf',
        };

        // When the user creates the bill with the PDF attached
        const reportID = createBill({
            domain: 'receiver.com',
            submitterEmail: 'vendor@vendor.com',
            merchant: 'Office chairs',
            amount: 12500,
            currency: CONST.CURRENCY.USD,
            date: '2026-12-01',
            receiverAccountID: 99,
            file: pdfFile,
        });

        // Then Bill_Create receives the PDF file alongside the bill fields and optimistic report IDs
        const [, params] = getRequiredWriteCall(jest.mocked(write).mock.calls, 0);
        expect(jest.mocked(write).mock.calls.at(0)?.at(0)).toBe(WRITE_COMMANDS.CREATE_BILL);
        expect(params).toEqual({
            domain: 'receiver.com',
            submitterEmail: 'vendor@vendor.com',
            merchant: 'Office chairs',
            amount: 12500,
            currency: CONST.CURRENCY.USD,
            date: '2026-12-01',
            file: pdfFile,
            reportID,
            invoiceReportID: params.invoiceReportID,
        });
    });

    describe('createBill in Spend', () => {
        const RECEIVER_ACCOUNT_ID = 99;
        const VENDOR_ACCOUNT_ID = 55;
        const VENDOR_EMAIL = 'vendor@vendor.com';
        const billInput = {
            domain: 'receiver.com',
            submitterEmail: VENDOR_EMAIL,
            merchant: 'Office chairs',
            amount: 12500,
            currency: CONST.CURRENCY.USD,
            date: '2026-12-01',
            receiverAccountID: RECEIVER_ACCOUNT_ID,
        };

        const getQueryJSON = (query: string) => {
            const queryJSON = buildSearchQueryJSON(query);
            if (!queryJSON) {
                throw new Error(`Invalid query: ${query}`);
            }
            return queryJSON;
        };
        const getSnapshotKey = (query: string) => `${ONYXKEYS.COLLECTION.SNAPSHOT}${getQueryJSON(query).hash}` as const;

        // Loads a search the way Search.ts does, so the snapshot records the query it was searched with
        const loadSearch = async (query: string, data: SearchResultDataType = {}) => {
            const {hash, type} = getQueryJSON(query);
            await Onyx.set(getSnapshotKey(query), {
                search: {hash, type, inputQuery: query, offset: 0, hasMoreResults: false, hasResults: false, isLoading: false, state: CONST.SEARCH.SNAPSHOT_STATE.LOADED},
                data,
            });
            await waitForBatchedUpdates();
        };

        // Applies a request's updates for one phase, as the app does offline, on success or on failure
        const applyUpdates = async (phase: 'optimisticData' | 'successData' | 'failureData', requestIndex = 0) => {
            const [, , onyxData] = jest.mocked(write).mock.calls.at(requestIndex) ?? [];
            await Onyx.update(onyxData?.[phase] ?? []);
            await waitForBatchedUpdates();
        };

        const getBillInSearch = async (query: string, reportID: string) => (await getOnyxValue(getSnapshotKey(query)))?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];

        beforeEach(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[RECEIVER_ACCOUNT_ID]: {accountID: RECEIVER_ACCOUNT_ID, login: 'tech@receiver.com', displayName: 'Receiver'}});
            await waitForBatchedUpdates();
        });

        it('shows a pending row with the vendor and receiver in a Bills list that was never opened', async () => {
            // Given a vendor the app doesn't know and no loaded Bills search

            // When the user creates a bill offline
            const reportID = createBill(billInput);
            await applyUpdates('optimisticData');

            // Then the Bills list has a snapshot that it can render
            const queryJSON = getQueryJSON('type:bill');
            const snapshot = await getOnyxValue(getSnapshotKey('type:bill'));
            expect(snapshot?.search).toMatchObject({hash: queryJSON.hash, type: CONST.SEARCH.DATA_TYPES.BILL, hasResults: true, isLoading: false});

            // And the snapshot has an access record, because the cache only evicts snapshots that have one
            expect((await getOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS))?.[queryJSON.hash]).toBeDefined();

            // And the bill's row is pending and shows who sent the bill and who receives it
            const [rows] = getSections({
                type: CONST.SEARCH.DATA_TYPES.BILL,
                data: snapshot?.data ?? {},
                currentAccountID: RECEIVER_ACCOUNT_ID,
                currentUserEmail: 'tech@receiver.com',
                queryJSON,
                translate: (key, ...parameters) => translate(CONST.LOCALES.EN, key, ...parameters),
                formatPhoneNumber: (phone) => phone,
                convertToDisplayString: (amount) => String(amount),
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                conciergeReportID: undefined,
                dateFnsLocale: undefined,
                reportAttributes: undefined,
                isBillPayBetaEnabled: true,
            });
            expect(rows).toEqual([
                expect.objectContaining({
                    reportID,
                    reportName: 'Office chairs',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    formattedFrom: VENDOR_EMAIL,
                    formattedTo: 'Receiver',
                    transactionCount: 1,
                }),
            ]);

            // And the generated vendor account stays out of the live bill, which would keep it if the server didn't replace it
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.billSenderAccountID).toBeUndefined();
            expect((await getBillInSearch('type:bill', reportID))?.billSenderAccountID).toBe(generateAccountID(VENDOR_EMAIL));
        });

        it('uses the account of a vendor the app knows', async () => {
            // Given a vendor in the personal details
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[VENDOR_ACCOUNT_ID]: {accountID: VENDOR_ACCOUNT_ID, login: VENDOR_EMAIL, displayName: 'Vendor'}});
            await waitForBatchedUpdates();

            // When the user creates a bill
            const reportID = createBill(billInput);
            await applyUpdates('optimisticData');

            // Then both the live bill and the row in Spend point to that vendor, because the app already has the vendor's real account
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.billSenderAccountID).toBe(VENDOR_ACCOUNT_ID);
            expect((await getBillInSearch('type:bill', reportID))?.billSenderAccountID).toBe(VENDOR_ACCOUNT_ID);
        });

        it('keeps the generated account of a placeholder contact out of the live bill', async () => {
            // Given a vendor the app only knows from a placeholder contact, which it adds when the user sends an expense to a new email offline
            const generatedAccountID = generateAccountID(VENDOR_EMAIL);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [generatedAccountID]: {accountID: generatedAccountID, login: VENDOR_EMAIL, displayName: VENDOR_EMAIL, isOptimisticPersonalDetail: true},
            });
            await waitForBatchedUpdates();

            // When the user creates a bill
            const reportID = createBill(billInput);
            await applyUpdates('optimisticData');

            // Then only the row in Spend points to the generated account, because the live bill would keep it if the server didn't replace it
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.billSenderAccountID).toBeUndefined();
            expect((await getBillInSearch('type:bill', reportID))?.billSenderAccountID).toBe(generatedAccountID);
        });

        it.each(['type:bill', 'type:bill status:outstanding'])('adds the bill once to an open "%s" search that never loaded', async (query) => {
            // Given a bill search the user opened for the first time while offline, so it has no snapshot that records its query
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(getQueryJSON(query));

            // When the user creates a bill
            const reportID = createBill(billInput);
            await applyUpdates('optimisticData');

            // Then the open search shows the bill
            expect(await getBillInSearch(query, reportID)).toBeDefined();

            // And it's written once, even if the open search is also the default Bills list that every new bill is added to
            const [, , onyxData] = jest.mocked(write).mock.calls.at(0) ?? [];
            expect(onyxData?.optimisticData?.filter(({key}) => key === getSnapshotKey(query))).toHaveLength(1);
        });

        it.each([
            ['type:bill status:outstanding', true],
            ['type:bill footer-currency:EUR', true],
            ['type:bill status:paid', false],
            ['type:bill action:approve', false],
            ['type:bill policyID:ABC', false],
            ['type:bill -policyID:ABC', false],
            ['type:expense-report', false],
        ])('adds the bill to a loaded "%s" search: %s', async (query, isExpected) => {
            // Given a search that was loaded before, so its snapshot records the query that the new bill is checked against
            await loadSearch(query);

            // When the user creates a submitted bill
            const reportID = createBill(billInput);
            await applyUpdates('optimisticData');

            // Then the bill is only added when the app can tell that it matches the query
            expect(!!(await getBillInSearch(query, reportID))).toBe(isExpected);
        });

        it('clears the pending state in Spend when the request succeeds', async () => {
            // Given a bill created offline
            const reportID = createBill(billInput);
            await applyUpdates('optimisticData');
            expect((await getBillInSearch('type:bill', reportID))?.pendingFields?.createReport).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

            // When the request succeeds
            await applyUpdates('successData');

            // Then the bill stays in Spend and is no longer pending, because Onyx copies the live bill's cleared pendingFields to the snapshot
            const bill = await getBillInSearch('type:bill', reportID);
            expect(bill?.reportID).toBe(reportID);
            expect(bill?.pendingFields?.createReport).toBeUndefined();
        });

        it('removes only the new bill from a loaded Bills list when the request fails', async () => {
            // Given a loaded Bills list with another bill, and a new bill created offline
            const otherReportID = '1';
            const loadedData: SearchResultDataType = {};
            loadedData[`${ONYXKEYS.COLLECTION.REPORT}${otherReportID}`] = {reportID: otherReportID, type: CONST.REPORT.TYPE.BILL};
            await loadSearch('type:bill', loadedData);
            const reportID = createBill(billInput);
            await applyUpdates('optimisticData');
            expect(await getBillInSearch('type:bill', reportID)).toBeDefined();

            // When the request fails
            await applyUpdates('failureData');

            // Then Spend doesn't list a bill that was never created, and the live bill keeps the error
            expect(await getBillInSearch('type:bill', reportID)).toBeUndefined();
            expect(await getBillInSearch('type:bill', otherReportID)).toBeDefined();
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.errorFields?.createReport).toBeDefined();

            // And the list still counts as loaded, because the page would request it again if it counted as loading
            expect(isSearchPending(await getOnyxValue(getSnapshotKey('type:bill')))).toBe(false);
        });

        it('keeps another new bill in a Bills list that was never loaded when the request fails', async () => {
            // Given two bills created offline before the Bills list was ever loaded
            const refusedReportID = createBill(billInput);
            await applyUpdates('optimisticData');
            const reportID = createBill({...billInput, merchant: 'Desks'});
            await applyUpdates('optimisticData', 1);

            // When the request of the first bill fails
            await applyUpdates('failureData');

            // Then only that bill leaves the list, because the other one still waits for its own request
            expect(await getBillInSearch('type:bill', refusedReportID)).toBeUndefined();
            expect(await getBillInSearch('type:bill', reportID)).toMatchObject({reportName: 'Desks', pendingFields: {createReport: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}});
        });

        it('leaves a Bills list that was never loaded waiting for its first request when the request fails', async () => {
            // Given a bill created offline before the Bills list was ever loaded
            const reportID = createBill(billInput);
            await applyUpdates('optimisticData');
            expect(await getBillInSearch('type:bill', reportID)).toBeDefined();

            // When the request fails
            await applyUpdates('failureData');

            // Then the bill leaves the list, which still counts as loading, because the page wouldn't request the user's other bills for a loaded list
            expect(await getBillInSearch('type:bill', reportID)).toBeUndefined();
            expect(isSearchPending(await getOnyxValue(getSnapshotKey('type:bill')))).toBe(true);
        });

        it('counts a Bills list as never loaded after it was cleared while a request was queued', async () => {
            // Given a bill whose list is cleared while its request is queued, as "Clear cache and restart" does, and whose request then fails
            createBill(billInput);
            await applyUpdates('optimisticData');
            await Onyx.set(getSnapshotKey('type:bill'), null);
            await applyUpdates('failureData');

            // When the user creates another bill
            createBill(billInput);
            await applyUpdates('optimisticData', 1);

            // Then the list counts as loading, because the page wouldn't request the user's other bills for a loaded list
            expect(isSearchPending(await getOnyxValue(getSnapshotKey('type:bill')))).toBe(true);
        });
    });

    it('marks a bill as paid with PayMoneyRequest and shows the pay action right away', () => {
        // Given a bill the payer marked as paid outside Expensify
        const bill: Report = {
            reportID: '123',
            type: CONST.REPORT.TYPE.BILL,
            currency: CONST.CURRENCY.USD,
            total: -175,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };

        // When the payer marks the bill as paid
        payBill({
            report: bill,
            paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            getCurrencyDecimals,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            rules: undefined,
        });

        // Then the bill uses PayMoneyRequest, which records the payment on the bill and its invoice
        expect(write).toHaveBeenCalledWith(
            WRITE_COMMANDS.PAY_MONEY_REQUEST,
            expect.objectContaining({
                iouReportID: '123',
                paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                full: true,
                amount: 175,
            }),
            expect.anything(),
        );
        const [, params, onyxData] = jest.mocked(write).mock.calls.at(0) ?? [];
        expect(params).not.toHaveProperty('bankAccountID');

        // And the request's pay action is added to the bill, so the payer sees the payment while offline
        const reportActionID = params && 'reportActionID' in params ? String(params.reportActionID) : '';
        expect(reportActionID).not.toBe('');
        expect(onyxData?.optimisticData).toContainEqual(
            expect.objectContaining({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}123`,
                value: {
                    [reportActionID]: expect.objectContaining({
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    }),
                },
            }),
        );

        // And the success sound plays once for the payment
        expect(playSound).toHaveBeenCalledTimes(1);
        expect(playSound).toHaveBeenCalledWith(SOUNDS.SUCCESS);
    });

    it('pays a bill by ACH with PayMoneyRequest from the chosen bank account', () => {
        // Given an approved bill and the payer's business bank account
        const bill: Report = {
            reportID: '456',
            type: CONST.REPORT.TYPE.BILL,
            currency: CONST.CURRENCY.USD,
            total: -175,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };

        // When the payer pays the bill from that bank account, with a saved payment method that isn't ACH, as bulk pay can
        payBill({
            report: bill,
            paymentMethodType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
            bankAccountID: 789,
            getCurrencyDecimals,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            rules: undefined,
        });

        // Then PayMoneyRequest debits that account by ACH for the amount shown on the bill, since it pays bills only by ACH or outside Expensify
        expect(write).toHaveBeenCalledWith(
            WRITE_COMMANDS.PAY_MONEY_REQUEST,
            expect.objectContaining({
                iouReportID: '456',
                paymentMethodType: CONST.IOU.PAYMENT_TYPE.VBBA,
                bankAccountID: 789,
                full: true,
                amount: 175,
            }),
            expect.anything(),
        );

        // And the success sound plays once for the payment
        expect(playSound).toHaveBeenCalledTimes(1);
        expect(playSound).toHaveBeenCalledWith(SOUNDS.SUCCESS);
    });

    it('skips the success sound when the caller handles sound itself', () => {
        // Given an approved bill paid from a caller like bulk pay that plays one sound for the batch
        const bill: Report = {
            reportID: '457',
            type: CONST.REPORT.TYPE.BILL,
            currency: CONST.CURRENCY.USD,
            total: -175,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };

        // When payBill is called with shouldPlaySuccessSound set to false
        payBill({
            report: bill,
            paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            getCurrencyDecimals,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            rules: undefined,
            shouldPlaySuccessSound: false,
        });

        // Then the payment still runs, and payBill does not play a duplicate sound
        expect(write).toHaveBeenCalledTimes(1);
        expect(playSound).not.toHaveBeenCalled();
    });

    it('includes Search snapshot updates when paying a bill from Ready to pay', () => {
        // Given an approved bill paid from the Ready to pay search
        const bill: Report = {
            reportID: '456',
            type: CONST.REPORT.TYPE.BILL,
            currency: CONST.CURRENCY.USD,
            total: -175,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const additionalOnyxData = getSearchPayOnyxData(987, bill.reportID, CONST.SEARCH.SEARCH_KEYS.BILLS_PAY);

        // When the payer marks the bill as paid from that search
        payBill({
            report: bill,
            paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            getCurrencyDecimals,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            rules: undefined,
            additionalOnyxData,
        });

        // Then the write includes the search's optimistic, success, and failure updates
        const onyxData = getRequiredWriteCall(jest.mocked(write).mock.calls, 0)[2];
        expect(onyxData?.optimisticData).toEqual(expect.arrayContaining(additionalOnyxData.optimisticData ?? []));
        expect(onyxData?.successData).toEqual(expect.arrayContaining(additionalOnyxData.successData ?? []));
        expect(onyxData?.failureData).toEqual(expect.arrayContaining(additionalOnyxData.failureData ?? []));
        expect(onyxData?.successData).toContainEqual(
            expect.objectContaining({
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}987`,
                value: {
                    data: {[`${ONYXKEYS.COLLECTION.REPORT}${bill.reportID}`]: null},
                },
            }),
        );
    });

    it('restores the bill and shows an error when the payment fails', () => {
        // Given an approved bill
        const bill: Report = {
            reportID: '789',
            type: CONST.REPORT.TYPE.BILL,
            currency: CONST.CURRENCY.USD,
            total: -175,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };

        // When the payer marks the bill as paid
        payBill({
            report: bill,
            paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            getCurrencyDecimals,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            rules: undefined,
        });

        // Then a failed request puts the bill back in its approved state and tells the payer the payment failed
        const reportRollback = getRequiredOnyxUpdate(
            getRequiredWriteCall(jest.mocked(write).mock.calls, 0)[2],
            'failureData',
            `${ONYXKEYS.COLLECTION.REPORT}789`,
            Onyx.METHOD.MERGE,
            true,
        ).value;
        expect(reportRollback).toMatchObject({
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        });
        expect(reportRollback).toHaveProperty('errorFields.reimbursed');
    });

    it('does not pay an invoice', () => {
        // Given an invoice. payBill pays only bills, and invoices keep their own payment flow.
        const invoice: Report = {
            reportID: '321',
            type: CONST.REPORT.TYPE.INVOICE,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };

        // When payBill gets the invoice
        payBill({
            report: invoice,
            paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            getCurrencyDecimals,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            rules: undefined,
        });

        // Then it sends no request and plays no sound
        expect(write).not.toHaveBeenCalled();
        expect(playSound).not.toHaveBeenCalled();
    });

    it('does not pay or play a sound when an ACH payment has no bank account', () => {
        // Given an approved bill paid by ACH without a bank account ID
        const bill: Report = {
            reportID: '322',
            type: CONST.REPORT.TYPE.BILL,
            currency: CONST.CURRENCY.USD,
            total: -175,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };

        // When payBill is called without a bankAccountID
        payBill({
            report: bill,
            paymentMethodType: CONST.IOU.PAYMENT_TYPE.VBBA,
            getCurrencyDecimals,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            rules: undefined,
        });

        // Then it sends no request and plays no sound
        expect(write).not.toHaveBeenCalled();
        expect(playSound).not.toHaveBeenCalled();
    });

    it('shows the paid next step and the pay message on the bill right away, and restores them if the payment fails', () => {
        // Given an approved bill that waits for its payer, with an earlier last message
        const waitingNextStep = {
            messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY,
            icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
        };
        const bill: Report = {
            reportID: '654',
            type: CONST.REPORT.TYPE.BILL,
            currency: CONST.CURRENCY.USD,
            total: -175,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            nextStep: waitingNextStep,
            lastMessageText: 'approved',
            lastMessageHtml: 'approved',
            lastVisibleActionCreated: '2026-11-01 00:00:00.000',
        };

        // When the payer marks the bill as paid
        payBill({
            report: bill,
            paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            getCurrencyDecimals,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            rules: undefined,
        });

        // Then the bill shows that no further action is needed and the pay action as its last message, like a paid expense report
        const onyxData = getRequiredWriteCall(jest.mocked(write).mock.calls, 0)[2];
        const optimisticBill = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}654`, Onyx.METHOD.MERGE, true).value;
        expect(optimisticBill).toMatchObject({
            nextStep: {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION},
            pendingFields: {nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        });
        expect(optimisticBill).not.toMatchObject({
            lastMessageText: bill.lastMessageText,
        });
        expect(optimisticBill).not.toMatchObject({
            lastVisibleActionCreated: bill.lastVisibleActionCreated,
        });

        // And a failed payment puts back the next step and the last message the bill had before
        const billRollback = getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.REPORT}654`, Onyx.METHOD.MERGE, true).value;
        expect(billRollback).toMatchObject({
            nextStep: waitingNextStep,
            lastMessageText: bill.lastMessageText,
            lastMessageHtml: bill.lastMessageHtml,
            lastVisibleActionCreated: bill.lastVisibleActionCreated,
            pendingFields: {nextStep: null},
        });
    });

    it('pays the reimbursable total of the bill', () => {
        // Given a bill whose reimbursable total differs from its total, because part of it isn't reimbursable
        const bill: Report = {
            reportID: '987',
            type: CONST.REPORT.TYPE.BILL,
            currency: CONST.CURRENCY.USD,
            total: -175,
            reimbursableTotal: -150,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };

        // When the payer marks the bill as paid
        payBill({
            report: bill,
            paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            getCurrencyDecimals,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            rules: undefined,
        });

        // Then the request pays the reimbursable total, the same amount the Pay button shows
        expect(write).toHaveBeenCalledWith(WRITE_COMMANDS.PAY_MONEY_REQUEST, expect.objectContaining({amount: 150}), expect.anything());
    });

    it('dismisses the payment error on the bill', async () => {
        // Given a bill that a failed payment left with an error
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}111`, {
            reportID: '111',
            type: CONST.REPORT.TYPE.BILL,
            errorFields: {
                reimbursed: getMicroSecondOnyxErrorWithTranslationKey('billPay.paymentFailed'),
            },
        });
        await waitForBatchedUpdates();

        // When the payer dismisses the error
        clearBillPaymentError('111');
        await waitForBatchedUpdates();

        // Then the bill no longer shows it
        let bill: OnyxEntry<Report>;
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT}111`,
            callback: (value) => {
                bill = value;
            },
        });
        expect(bill?.errorFields?.reimbursed).toBeUndefined();
    });
});
