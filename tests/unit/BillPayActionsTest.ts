import {clearBillPaymentError, createBill, payBill} from '@libs/actions/BillPay';
import {getSearchPayOnyxData} from '@libs/actions/Search';
import {write} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import playSound, {SOUNDS} from '@libs/Sound';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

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

        // And the global quick action updates optimistically to Create bill and clears on failure when none existed before
        expect(getRequiredOnyxUpdate(onyxData, 'optimisticData', ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, Onyx.METHOD.SET, true).value).toEqual({
            action: CONST.QUICK_ACTIONS.CREATE_BILL,
            isFirstQuickAction: true,
        });
        expect(getRequiredOnyxUpdate(onyxData, 'failureData', ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, Onyx.METHOD.SET).value).toBeNull();
    });

    it('restores the previous quick action if CreateBill fails', () => {
        // Given a user whose previous global quick action was creating an expense
        const previousQuickAction = {
            action: CONST.QUICK_ACTIONS.REQUEST_MANUAL,
            chatReportID: '123',
        };

        // When the user creates a bill
        createBill({
            domain: 'receiver.com',
            submitterEmail: 'vendor@vendor.com',
            merchant: 'Office chairs',
            amount: 12500,
            currency: CONST.CURRENCY.USD,
            date: '2026-12-01',
            receiverAccountID: 99,
            quickAction: previousQuickAction,
        });

        // Then the quick action optimistically switches to Create bill with isFirstQuickAction false and restores the previous one on failure
        const [, , onyxData] = getRequiredWriteCall(jest.mocked(write).mock.calls, 0);
        expect(getRequiredOnyxUpdate(onyxData, 'optimisticData', ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, Onyx.METHOD.SET, true).value).toEqual({
            action: CONST.QUICK_ACTIONS.CREATE_BILL,
            isFirstQuickAction: false,
        });
        expect(getRequiredOnyxUpdate(onyxData, 'failureData', ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, Onyx.METHOD.SET, true).value).toEqual(previousQuickAction);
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
