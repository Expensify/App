import {clearBillPaymentError, createBill, payBill} from '@libs/actions/BillPay';
import deleteReport from '@libs/actions/Report/DeleteReport';
import {getSearchPayOnyxData} from '@libs/actions/Search';
import {write} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import getBase62ReportID from '@libs/getBase62ReportID';
import playSound, {SOUNDS} from '@libs/Sound';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import {getOnyxData, getRequiredOnyxUpdate, getRequiredWriteCall} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/API');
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
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('creates a bill with CreateBill and shows it in full right away', () => {
        // Given the details of a vendor's invoice for the technical contact of the user's domain
        const billInput = {
            domain: 'receiver.com',
            submitterEmail: 'vendor@vendor.com',
            merchant: 'Office chairs',
            amount: 12500,
            currency: CONST.CURRENCY.USD,
            date: '2026-12-01',
            receiverAccountID: 99,
            receiverEmail: 'receiver@receiver.com',
            billSenderAccountID: 77,
            currentUserAccountID: 42,
            getCurrencyDecimals,
        };

        // When the user creates the bill
        const getMicrosecondsSpy = jest.spyOn(DateUtils, 'getMicroseconds').mockReturnValue(ERROR_KEY);
        const reportID = createBill(billInput);
        getMicrosecondsSpy.mockRestore();

        // Then CreateBill gets the invoice details and every client ID for the bill, its actions, its transaction, and its thread
        const [, params, onyxData] = getRequiredWriteCall(jest.mocked(write).mock.calls, 0);
        expect(jest.mocked(write).mock.calls.at(0)?.at(0)).toBe(WRITE_COMMANDS.CREATE_BILL);
        const createdReportActionID = 'createdReportActionID' in params ? String(params.createdReportActionID) : '';
        const submittedReportActionID = 'submittedReportActionID' in params ? String(params.submittedReportActionID) : '';
        const transactionID = 'transactionID' in params ? String(params.transactionID) : '';
        const reportActionID = 'reportActionID' in params ? String(params.reportActionID) : '';
        const transactionThreadReportID = 'transactionThreadReportID' in params ? String(params.transactionThreadReportID) : '';
        const createdReportActionIDForThread = 'createdReportActionIDForThread' in params ? String(params.createdReportActionIDForThread) : '';
        const invoiceReportID = 'invoiceReportID' in params ? String(params.invoiceReportID) : '';

        expect(params).toEqual({
            domain: 'receiver.com',
            submitterEmail: 'vendor@vendor.com',
            merchant: 'Office chairs',
            amount: 12500,
            currency: CONST.CURRENCY.USD,
            date: '2026-12-01',
            reportID,
            invoiceReportID,
            createdReportActionID,
            submittedReportActionID,
            transactionID,
            reportActionID,
            transactionThreadReportID,
            createdReportActionIDForThread,
        });
        expect(new Set([reportID, invoiceReportID, transactionThreadReportID]).size).toBe(3);
        expect(new Set([createdReportActionID, reportActionID, submittedReportActionID, createdReportActionIDForThread]).size).toBe(4);
        expect(transactionID).not.toBe('');

        // And the bill shows right away as a submitted single-expense bill for the technical contact, with optimistic metadata
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
        const reportMetadataKey = `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}` as const;
        const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
        const threadReportKey = `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}` as const;
        const threadMetadataKey = `${ONYXKEYS.COLLECTION.REPORT_METADATA}${transactionThreadReportID}` as const;
        const threadActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}` as const;

        expect(getRequiredOnyxUpdate(onyxData, 'optimisticData', reportKey, Onyx.METHOD.MERGE, true).value).toEqual(
            expect.objectContaining({
                reportID,
                type: CONST.REPORT.TYPE.BILL,
                reportName: `${CONST.REPORT.DEFAULT_BILL_REPORT_NAME_PREFIX}${getBase62ReportID(Number(invoiceReportID))}`,
                ownerAccountID: 99,
                managerID: 99,
                billSenderAccountID: 77,
                total: -12500,
                currency: CONST.CURRENCY.USD,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                transactionCount: 1,
                pendingFields: {
                    createReport: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            }),
        );
        expect(getRequiredOnyxUpdate(onyxData, 'optimisticData', reportMetadataKey, Onyx.METHOD.MERGE, true).value).toEqual({
            isOptimisticReport: true,
        });

        // And the bill's CREATED, expense, and SUBMITTED actions are written with the IDs sent to CreateBill
        expect(getRequiredOnyxUpdate(onyxData, 'optimisticData', reportActionsKey, Onyx.METHOD.MERGE, true).value).toEqual({
            [createdReportActionID]: expect.objectContaining({
                reportActionID: createdReportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                actorAccountID: 99,
                originalMessage: {processor: 42},
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            }),
            [reportActionID]: expect.objectContaining({
                reportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: 99,
                childReportID: transactionThreadReportID,
                originalMessage: expect.objectContaining({
                    IOUTransactionID: transactionID,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                }),
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            }),
            [submittedReportActionID]: expect.objectContaining({
                reportActionID: submittedReportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                actorAccountID: 99,
                submitterEmail: 'vendor@vendor.com',
                originalMessage: expect.objectContaining({
                    to: 'receiver@receiver.com',
                    submittedTo: 99,
                }),
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            }),
        });

        // And the bill's transaction and its transaction thread are written so the expense renders inline right away
        expect(getRequiredOnyxUpdate(onyxData, 'optimisticData', transactionKey, Onyx.METHOD.MERGE, true).value).toEqual(
            expect.objectContaining({
                transactionID,
                reportID,
                amount: -12500,
                currency: CONST.CURRENCY.USD,
                merchant: 'Office chairs',
                created: '2026-12-01',
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            }),
        );
        const optimisticThread = getRequiredOnyxUpdate(onyxData, 'optimisticData', threadReportKey, Onyx.METHOD.MERGE, true).value;
        expect(optimisticThread).toEqual(
            expect.objectContaining({
                reportID: transactionThreadReportID,
                parentReportID: reportID,
                parentReportActionID: reportActionID,
                pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            }),
        );
        expect(optimisticThread).not.toHaveProperty('errorFields');
        expect(getRequiredOnyxUpdate(onyxData, 'optimisticData', threadMetadataKey, Onyx.METHOD.MERGE, true).value).toEqual({
            isOptimisticReport: true,
        });
        expect(getRequiredOnyxUpdate(onyxData, 'optimisticData', threadActionsKey, Onyx.METHOD.MERGE, true).value).toEqual({
            [createdReportActionIDForThread]: expect.objectContaining({
                reportActionID: createdReportActionIDForThread,
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                actorAccountID: 99,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            }),
        });

        // And the pending state and optimistic metadata clear when the request succeeds
        expect(getRequiredOnyxUpdate(onyxData, 'successData', reportKey, Onyx.METHOD.MERGE, true).value).toEqual({pendingFields: {createReport: null}});
        expect(getRequiredOnyxUpdate(onyxData, 'successData', reportMetadataKey, Onyx.METHOD.MERGE, true).value).toEqual({isOptimisticReport: false});
        expect(getRequiredOnyxUpdate(onyxData, 'successData', reportActionsKey, Onyx.METHOD.MERGE, true).value).toEqual({
            [createdReportActionID]: {pendingAction: null},
            [reportActionID]: {pendingAction: null},
            [submittedReportActionID]: {pendingAction: null},
        });
        expect(getRequiredOnyxUpdate(onyxData, 'successData', transactionKey, Onyx.METHOD.MERGE, true).value).toEqual({pendingAction: null});
        expect(getRequiredOnyxUpdate(onyxData, 'successData', threadReportKey, Onyx.METHOD.MERGE, true).value).toEqual({pendingFields: {createChat: null}});
        expect(getRequiredOnyxUpdate(onyxData, 'successData', threadMetadataKey, Onyx.METHOD.MERGE, true).value).toEqual({isOptimisticReport: false});
        expect(getRequiredOnyxUpdate(onyxData, 'successData', threadActionsKey, Onyx.METHOD.MERGE, true).value).toEqual({
            [createdReportActionIDForThread]: {pendingAction: null},
        });

        // And a failed request leaves an error on the bill and clears pending states, so the user knows that it was not created
        expect(getRequiredOnyxUpdate(onyxData, 'failureData', reportKey, Onyx.METHOD.MERGE, true).value).toEqual({
            pendingFields: {createReport: null},
            errorFields: {
                createReport: getMicroSecondOnyxErrorWithTranslationKey('billPay.createFailed', ERROR_KEY),
            },
        });
        expect(getRequiredOnyxUpdate(onyxData, 'failureData', reportActionsKey, Onyx.METHOD.MERGE, true).value).toEqual({
            [createdReportActionID]: {pendingAction: null},
            [reportActionID]: {pendingAction: null},
            [submittedReportActionID]: {pendingAction: null},
        });
        expect(getRequiredOnyxUpdate(onyxData, 'failureData', transactionKey, Onyx.METHOD.MERGE, true).value).toEqual({pendingAction: null});
        expect(getRequiredOnyxUpdate(onyxData, 'failureData', threadReportKey, Onyx.METHOD.MERGE, true).value).toEqual({
            pendingFields: {createChat: null},
            errorFields: {createChat: getMicroSecondOnyxErrorWithTranslationKey('billPay.createFailed', ERROR_KEY)},
        });
        expect(getRequiredOnyxUpdate(onyxData, 'failureData', threadActionsKey, Onyx.METHOD.MERGE, true).value).toEqual({
            [createdReportActionIDForThread]: {pendingAction: null},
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
            receiverEmail: 'receiver@receiver.com',
            currentUserAccountID: 42,
            getCurrencyDecimals,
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
            createdReportActionID: params.createdReportActionID,
            submittedReportActionID: params.submittedReportActionID,
            transactionID: params.transactionID,
            reportActionID: params.reportActionID,
            transactionThreadReportID: params.transactionThreadReportID,
            createdReportActionIDForThread: params.createdReportActionIDForThread,
        });
    });

    it('removes the optimistic bill, transaction, thread, and metadata when the creation error is dismissed', async () => {
        // Given a bill whose optimistic data was applied and whose CreateBill request failed
        await Onyx.clear();
        const reportID = createBill({
            domain: 'receiver.com',
            submitterEmail: 'vendor@vendor.com',
            merchant: 'Office chairs',
            amount: 12500,
            currency: CONST.CURRENCY.USD,
            date: '2026-12-01',
            receiverAccountID: 99,
            receiverEmail: 'receiver@receiver.com',
            currentUserAccountID: 42,
            getCurrencyDecimals,
        });
        const [, params, onyxData] = jest.mocked(write).mock.calls.at(0) ?? [];
        const transactionID = params && 'transactionID' in params ? String(params.transactionID) : '';
        const transactionThreadReportID = params && 'transactionThreadReportID' in params ? String(params.transactionThreadReportID) : '';

        await Onyx.update(onyxData?.optimisticData ?? []);
        await Onyx.update(onyxData?.failureData ?? []);
        await waitForBatchedUpdates();

        // When the user dismisses the bill creation error
        deleteReport(reportID, true);
        await waitForBatchedUpdates();

        // Then the bill report, its transaction, its thread, and their metadata and actions are all removed from Onyx
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${transactionThreadReportID}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`)).toBeUndefined();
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
