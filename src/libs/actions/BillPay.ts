/** Creates bills through Classic's bill intake, and pays bills with PayMoneyRequest. A bill has no parent chat, so it can't use payMoneyRequest. */
import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import {write} from '@libs/API';
import type {CreateBillParams, PayMoneyRequestParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {isBillReport} from '@libs/BillUtils';
import DateUtils from '@libs/DateUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import getBase62ReportID from '@libs/getBase62ReportID';
import Log from '@libs/Log';
import {buildOptimisticNextStep} from '@libs/NextStepUtils';
import {getOriginalMessage, getReportActionHtml, getReportActionText} from '@libs/ReportActionsUtils';
import {
    buildOptimisticCreatedReportAction,
    buildOptimisticIOUReportAction,
    buildOptimisticSubmittedReportAction,
    buildTransactionThread,
    generateReportID,
    getReimbursableTotal,
} from '@libs/ReportUtils';
import playSound, {SOUNDS} from '@libs/Sound';
import buildOptimisticTransaction from '@libs/TransactionUtils/buildOptimisticTransaction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Rule} from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';
import type {OnyxData} from '@src/types/onyx/Request';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type AdditionalPayOnyxData from './IOU/types/AdditionalPayOnyxData';

import mergeAdditionalPayOnyxData from './IOU/mergeAdditionalPayOnyxData';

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

type CreateBillInput = Omit<
    CreateBillParams,
    'reportID' | 'invoiceReportID' | 'createdReportActionID' | 'submittedReportActionID' | 'transactionID' | 'reportActionID' | 'transactionThreadReportID' | 'createdReportActionIDForThread'
> & {
    /** Account of the technical contact who receives the bill, when the app knows it */
    receiverAccountID: number | undefined;

    /** Email of the technical contact who receives the bill */
    receiverEmail: string;

    /** Account of the vendor who sent the invoice, when the app knows it */
    billSenderAccountID?: number;

    /** Account of the user creating the bill, so the optimistic transaction thread includes them */
    currentUserAccountID: number;

    /** Gets the decimals of a currency, to format the amount on the expense and submit actions */
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
};

/** Creates a bill for the vendor's invoice. Returns the ID of the new bill, so the caller can open it. */
function createBill({receiverAccountID, receiverEmail, billSenderAccountID, currentUserAccountID, getCurrencyDecimals, file, ...params}: CreateBillInput): string {
    const reportID = generateReportID();
    const invoiceReportID = generateReportID();
    // Stagger timestamps so the CREATED, expense, and SUBMITTED actions sort in chronological order.
    const submittedCreated = DateUtils.getDBTime();
    const iouActionCreated = DateUtils.subtractMillisecondsFromDateTime(submittedCreated, 1);
    const billCreated = DateUtils.subtractMillisecondsFromDateTime(submittedCreated, 2);
    const actorAccountID = receiverAccountID ?? currentUserAccountID;

    const createdAction = {
        ...buildOptimisticCreatedReportAction({
            emailCreatingAction: receiverEmail,
            created: billCreated,
            currentUserAccountID: actorAccountID,
            currentUserEmail: receiverEmail,
        }),
        // Bill Pay history credits the creation and submission rows to the processor, falling back to Concierge when omitted.
        originalMessage: {processor: currentUserAccountID},
    };

    const transaction = buildOptimisticTransaction({
        transactionParams: {
            // A bill stores the amount owed as a negative amount, like an expense report.
            amount: -params.amount,
            currency: params.currency,
            reportID,
            created: params.date,
            merchant: params.merchant,
            category: '',
            reimbursable: true,
            billable: false,
        },
    });

    const iouAction = buildOptimisticIOUReportAction({
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        amount: params.amount,
        currency: params.currency,
        comment: '',
        participants: [],
        transactionID: transaction.transactionID,
        iouReportID: reportID,
        created: iouActionCreated,
        getCurrencyDecimals,
    });
    iouAction.actorAccountID = actorAccountID;

    const baseSubmittedAction = buildOptimisticSubmittedReportAction(-params.amount, params.currency, reportID, undefined, undefined, undefined, getCurrencyDecimals);
    const submittedAction = {
        ...baseSubmittedAction,
        created: submittedCreated,
        actorAccountID,
        // Bill Pay history reads the vendor email from the submission action when the sender's personal details aren't loaded.
        submitterEmail: params.submitterEmail,
        originalMessage: {
            ...getOriginalMessage(baseSubmittedAction),
            to: receiverEmail,
            ...(receiverAccountID ? {submittedTo: receiverAccountID} : {}),
        },
    };

    const optimisticBillReport: Report = {
        reportID,
        type: CONST.REPORT.TYPE.BILL,
        // Auth names a bill created from a Bill Pay invoice after the invoice's short report ID.
        reportName: `${CONST.REPORT.DEFAULT_BILL_REPORT_NAME_PREFIX}${getBase62ReportID(Number(invoiceReportID))}`,

        // Classic submits the bill to the technical contact, who owns and approves it.
        ownerAccountID: receiverAccountID,
        managerID: receiverAccountID,
        ...(billSenderAccountID ? {billSenderAccountID} : {}),

        // A bill stores the amount owed as a negative total, like an expense report.
        total: -params.amount,
        currency: params.currency,
        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        transactionCount: 1,
        created: billCreated,
        lastVisibleActionCreated: submittedCreated,
        lastMessageText: getReportActionText(submittedAction),
        lastMessageHtml: getReportActionHtml(submittedAction),
        lastActorAccountID: actorAccountID,
        pendingFields: {createReport: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
    };

    const transactionThread = buildTransactionThread(iouAction, optimisticBillReport, currentUserAccountID);
    iouAction.childReportID = transactionThread.reportID;

    const threadCreatedAction = buildOptimisticCreatedReportAction({
        emailCreatingAction: receiverEmail,
        created: iouActionCreated,
        currentUserAccountID: actorAccountID,
        currentUserEmail: receiverEmail,
    });

    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
    const reportMetadataKey = `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}` as const;
    const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
    const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
    const threadReportKey = `${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}` as const;
    const threadMetadataKey = `${ONYXKEYS.COLLECTION.REPORT_METADATA}${transactionThread.reportID}` as const;
    const threadActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThread.reportID}` as const;

    const onyxData: OnyxData<
        typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION
    > = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: optimisticBillReport,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportMetadataKey,
                value: {isOptimisticReport: true},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [createdAction.reportActionID]: createdAction,
                    [iouAction.reportActionID]: iouAction,
                    [submittedAction.reportActionID]: submittedAction,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: transaction,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: threadReportKey,
                value: {
                    ...transactionThread,
                    pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: threadMetadataKey,
                value: {isOptimisticReport: true},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: threadActionsKey,
                value: {
                    [threadCreatedAction.reportActionID]: threadCreatedAction,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: {pendingFields: {createReport: null}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportMetadataKey,
                value: {isOptimisticReport: false},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [createdAction.reportActionID]: {pendingAction: null},
                    [iouAction.reportActionID]: {pendingAction: null},
                    [submittedAction.reportActionID]: {pendingAction: null},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {pendingAction: null},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: threadReportKey,
                value: {pendingFields: {createChat: null}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: threadMetadataKey,
                value: {isOptimisticReport: false},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: threadActionsKey,
                value: {
                    [threadCreatedAction.reportActionID]: {pendingAction: null},
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: {
                    pendingFields: {createReport: null},
                    errorFields: {
                        createReport: getMicroSecondOnyxErrorWithTranslationKey('billPay.createFailed'),
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [createdAction.reportActionID]: {pendingAction: null},
                    [iouAction.reportActionID]: {pendingAction: null},
                    [submittedAction.reportActionID]: {pendingAction: null},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {pendingAction: null},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: threadReportKey,
                value: {
                    pendingFields: {createChat: null},
                    errorFields: {createChat: getMicroSecondOnyxErrorWithTranslationKey('billPay.createFailed')},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: threadActionsKey,
                value: {
                    [threadCreatedAction.reportActionID]: {pendingAction: null},
                },
            },
        ],
    };

    const requestParams: CreateBillParams = {
        ...params,
        ...(file ? {file} : {}),
        reportID,
        invoiceReportID,
        createdReportActionID: createdAction.reportActionID,
        submittedReportActionID: submittedAction.reportActionID,
        transactionID: transaction.transactionID,
        reportActionID: iouAction.reportActionID,
        transactionThreadReportID: transactionThread.reportID,
        createdReportActionIDForThread: threadCreatedAction.reportActionID,
    };

    write(WRITE_COMMANDS.CREATE_BILL, requestParams, onyxData);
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
