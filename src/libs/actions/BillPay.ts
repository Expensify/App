/** Creates bills through Classic's bill intake, and pays bills with PayMoneyRequest. A bill has no parent chat, so it can't use payMoneyRequest. */
import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import {write} from '@libs/API';
import type {CreateBillParams, PayMoneyRequestParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {isBillReport} from '@libs/BillUtils';
import DateUtils from '@libs/DateUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import Log from '@libs/Log';
import {buildOptimisticNextStep} from '@libs/NextStepUtils';
import {getPersonalDetail, getPersonalDetailByLogin} from '@libs/PersonalDetailsStore';
import {getReportActionHtml, getReportActionText} from '@libs/ReportActionsUtils';
import {buildOptimisticIOUReportAction, generateReportID, getReimbursableTotal} from '@libs/ReportUtils';
import playSound, {SOUNDS} from '@libs/Sound';
import {generateAccountID} from '@libs/UserUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Rule} from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';
import type {OnyxData} from '@src/types/onyx/Request';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type AdditionalPayOnyxData from './IOU/types/AdditionalPayOnyxData';

import mergeAdditionalPayOnyxData from './IOU/mergeAdditionalPayOnyxData';
import {getBillSearchOptimisticData} from './IOU/SearchUpdate';

type PayBillParams = {
    /** The bill to pay */
    report: OnyxEntry<Report>;

    /** How the payer pays: by bank account (ACH) or outside Expensify */
    paymentMethodType: PaymentMethodType;

    /** The payer's bank account for an ACH payment */
    bankAccountID?: number;

    /** Masked number of that bank account, saved on the pay action so every viewer sees the same account */
    accountNumber?: string;

    /** Gets the decimals of a currency, to format the amount on the pay action */
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];

    /** The copilot paying on behalf of the account, if any */
    delegateAccountID: number | undefined;

    /** Whether the payer chose tracking expenses during onboarding, which changes the next step */
    isTrackIntentUser: boolean | undefined;

    /** The approval workflow rules, which the optimistic next step reads */
    rules: OnyxCollection<Rule>;

    /** Extra Onyx updates, such as the Search snapshot updates when the user pays from Search */
    additionalOnyxData?: AdditionalPayOnyxData;

    /** Defaults to true. Bulk pay passes false so it plays one sound for the batch. */
    shouldPlaySuccessSound?: boolean;
};

type CreateBillInput = Omit<CreateBillParams, 'reportID' | 'invoiceReportID'> & {
    /** Account of the technical contact who receives the bill, when the app knows it */
    receiverAccountID: number | undefined;
};

/** Creates a bill for the vendor's invoice. Returns the ID of the new bill, so the caller can open it. */
function createBill({receiverAccountID, file, ...params}: CreateBillInput): string {
    const reportID = generateReportID();
    const invoiceReportID = generateReportID();
    const created = DateUtils.getDBTime();
    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
    const receiverDetails = getPersonalDetail(receiverAccountID);
    const vendorDetails = getPersonalDetailByLogin(params.submitterEmail);
    const senderAccountID = vendorDetails?.accountID ?? generateAccountID(params.submitterEmail);
    const optimisticBill: Report = {
        reportID,
        type: CONST.REPORT.TYPE.BILL,
        reportName: params.merchant,

        // Classic submits the bill to the technical contact, who owns and approves it.
        ownerAccountID: receiverAccountID,
        managerID: receiverAccountID,

        // The report header shows the avatar of the first participant.
        ...(receiverAccountID && {participants: {[receiverAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN}}}),

        // A bill stores the amount owed as a negative total, like an expense report.
        total: -params.amount,
        currency: params.currency,
        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        created,
        lastVisibleActionCreated: created,
        pendingFields: {createReport: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: optimisticBill,
            },
            ...getBillSearchOptimisticData({
                // The live bill gets neither field. Reject would go to the sender, whose account can be a generated one,
                // and the Inbox preview of a bill with a count names its workspace, which only the server knows.
                bill: {...optimisticBill, billSenderAccountID: senderAccountID, transactionCount: 1},
                personalDetails: {
                    [senderAccountID]: vendorDetails ?? {accountID: senderAccountID, login: params.submitterEmail, displayName: params.submitterEmail},
                    ...(receiverDetails && {[receiverDetails.accountID]: receiverDetails}),
                },
            }),
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: {pendingFields: {createReport: null}},
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: {
                    errorFields: {
                        createReport: getMicroSecondOnyxErrorWithTranslationKey('billPay.createFailed'),
                    },
                },
            },
        ],
    };

    write(WRITE_COMMANDS.CREATE_BILL, {...params, ...(file ? {file} : {}), reportID, invoiceReportID}, onyxData);
    return reportID;
}

function payBill({
    report,
    paymentMethodType,
    bankAccountID,
    accountNumber,
    getCurrencyDecimals,
    delegateAccountID,
    isTrackIntentUser,
    rules,
    additionalOnyxData,
    shouldPlaySuccessSound = true,
}: PayBillParams) {
    const isMarkedAsPaid = paymentMethodType === CONST.IOU.PAYMENT_TYPE.ELSEWHERE;
    if (!report || !isBillReport(report) || (!isMarkedAsPaid && !bankAccountID)) {
        Log.warn('[BillPay] Not paying the bill, because the bill or the bank account for an ACH payment is missing', {reportID: report?.reportID, paymentMethodType});
        return;
    }

    // A bill stores its total as a negative amount, like an expense report.
    const total = getReimbursableTotal(report);

    // PayMoneyRequest pays a bill only by ACH or outside Expensify, so any bank payment is sent as ACH.
    const billPaymentType = isMarkedAsPaid ? CONST.IOU.PAYMENT_TYPE.ELSEWHERE : CONST.IOU.PAYMENT_TYPE.VBBA;

    // PayMoneyRequest adds a pay action to the bill, like it does on expense reports, so show it right away.
    const payAction = buildOptimisticIOUReportAction({
        type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
        amount: -total,
        currency: report.currency ?? '',
        comment: '',
        participants: [],
        transactionID: '',
        paymentType: billPaymentType,
        iouReportID: report.reportID,
        isSettlingUp: true,
        bankAccountID,
        accountNumber,
        delegateAccountIDParam: delegateAccountID,
        getCurrencyDecimals,
    });

    // A paid report has no next approver, so personalDetailsByLogins isn't needed.
    const optimisticNextStep = buildOptimisticNextStep({
        report,
        predictedNextStatus: CONST.REPORT.STATUS_NUM.REIMBURSED,
        isTrackIntentUser,
        rules,
        personalDetailsByLogins: undefined,
    });

    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}` as const;
    const actionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}` as const;
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: {
                    stateNum: isMarkedAsPaid ? CONST.REPORT.STATE_NUM.APPROVED : CONST.REPORT.STATE_NUM.BILLING,
                    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                    lastMessageText: getReportActionText(payAction),
                    lastMessageHtml: getReportActionHtml(payAction),
                    lastVisibleActionCreated: payAction.created,
                    nextStep: optimisticNextStep,
                    pendingFields: {
                        reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                    errorFields: {reimbursed: null},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: actionsKey,
                value: {[payAction.reportActionID]: payAction},
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: {pendingFields: {reimbursed: null, nextStep: null}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: actionsKey,
                value: {[payAction.reportActionID]: {pendingAction: null}},
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: {
                    stateNum: report.stateNum,
                    statusNum: report.statusNum,
                    lastMessageText: report.lastMessageText ?? null,
                    lastMessageHtml: report.lastMessageHtml ?? null,
                    lastVisibleActionCreated: report.lastVisibleActionCreated ?? null,
                    nextStep: report.nextStep ?? null,
                    pendingFields: {reimbursed: null, nextStep: null},
                    errorFields: {
                        reimbursed: getMicroSecondOnyxErrorWithTranslationKey('billPay.paymentFailed'),
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: actionsKey,
                value: {
                    [payAction.reportActionID]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('billPay.paymentFailed'),
                    },
                },
            },
        ],
    };

    const params: PayMoneyRequestParams = {
        iouReportID: report.reportID,
        chatReportID: report.chatReportID,
        reportActionID: payAction.reportActionID,
        paymentMethodType: billPaymentType,
        full: true,
        amount: Math.abs(total),
        ...(isMarkedAsPaid ? {} : {bankAccountID}),
    };
    if (shouldPlaySuccessSound) {
        playSound(SOUNDS.SUCCESS);
    }
    write(WRITE_COMMANDS.PAY_MONEY_REQUEST, params, mergeAdditionalPayOnyxData(onyxData, additionalOnyxData));
}

/** Dismisses the error that a failed payment left on the bill's Pay button. */
function clearBillPaymentError(reportID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        errorFields: {reimbursed: null},
    });
}

export {createBill, payBill, clearBillPaymentError};
