import type {PaymentMethod} from '@components/KYCWall/types';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';
import type {SearchQueryString} from '@components/Search/types';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import * as API from '@libs/API';
import type {MarkReportPaymentReceivedParams, PayInvoiceParams, PayMoneyRequestParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getCommandURL} from '@libs/ApiUtils';
import {getBusinessBankAccountForPayment, getWiseBankAccountForPayment, shouldGetWiseQuote, shouldSetUpGlobalReimbursementsBeforePaying} from '@libs/BankAccountUtils';
import {isBillReport} from '@libs/BillUtils';
import DateUtils from '@libs/DateUtils';
import HttpsError from '@libs/Errors/HttpsError';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import enhanceParameters from '@libs/Network/enhanceParameters';
import moveJWTAuthTokenToHeader from '@libs/Network/moveJWTAuthTokenToHeader';
import {getIsOffline} from '@libs/NetworkState';
import {buildOptimisticNextStep, buildOptimisticWaitingForPaymentNextStep} from '@libs/NextStepUtils';
import {rand64} from '@libs/NumberUtils';
import {getPersonalDetailsForAccountIDs} from '@libs/PersonalDetailsUtils';
import {isInstantSubmitEnabled, isPaidGroupPolicy, isPolicyAdmin, isSubmitPolicy} from '@libs/PolicyUtils';
import {getAllReportActions, getElsewherePaymentReportActionMessageBG, getReportActionHtml, getReportActionText, isCreatedAction} from '@libs/ReportActionsUtils';
import {
    buildOptimisticCancelPaymentReportAction,
    buildOptimisticIOUReportAction,
    getLatestStandingApprovalAction,
    getReimbursableTotal,
    getUnheldReimbursableTotal,
    hasHeldExpenses as hasHeldExpensesReportUtils,
    hasOutstandingChildRequest,
    isExpenseReport,
    isIndividualInvoiceRoom,
    isInvoiceReport as isInvoiceReportReportUtils,
    isIOUReport,
    isReportManuallyReimbursed,
    updateReportPreview,
} from '@libs/ReportUtils';
import playSound, {SOUNDS} from '@libs/Sound';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {shouldSplitScanFailedTransactions} from '@libs/TransactionUtils';

import {showEnableGlobalReimbursementsModal} from '@userActions/App';
import {markExportInitiatedLocally} from '@userActions/Export';
import {followPaymentWithoutWiseQuote} from '@userActions/PaymentsWithoutWiseQuote';
import {buildPolicyData, generatePolicyID} from '@userActions/Policy/Policy';
import type {BuildPolicyDataKeys} from '@userActions/Policy/Policy';
import {completeOnboarding} from '@userActions/Report';
import {notifyNewAction} from '@userActions/Report/reportActionSubscribers';
import {getIntroSelectedCompanySize, getOnboardingMessages} from '@userActions/Welcome/OnboardingFlow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';
import type {OnyxData} from '@src/types/onyx/Request';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry, OnyxKey, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {format} from 'date-fns';
import Onyx from 'react-native-onyx';

import type AdditionalPayOnyxData from './types/AdditionalPayOnyxData';

import {getAllPersonalDetails, getAllReportNameValuePairs, getAllTransactionViolations} from '.';
import {getReportFromHoldRequestsOnyxData} from './Hold';
import mergeAdditionalPayOnyxData from './mergeAdditionalPayOnyxData';
import {getReportPreviewReportAction} from './MoneyRequestBuilder';

type PayInvoiceArgs = {
    paymentMethodType: PaymentMethodType;
    chatReport: OnyxTypes.Report;
    invoiceReport: OnyxEntry<OnyxTypes.Report>;
    invoiceReportTransactions: OnyxTypes.Transaction[];
    introSelected: OnyxEntry<OnyxTypes.IntroSelected>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    currentUserLocalCurrency: string;
    payAsBusiness?: boolean;
    existingB2BInvoiceReport?: OnyxEntry<OnyxTypes.Report>;
    methodID?: number;
    paymentMethod?: PaymentMethod;
    activePolicy?: OnyxTypes.Policy;
    conciergeChat: OnyxEntry<OnyxTypes.Report>;
    isASAPSubmitBetaEnabled: boolean;
    isSelfTourViewed: boolean | undefined;
    defaultWorkspaceName: string;
    chatReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    additionalOnyxData?: AdditionalPayOnyxData;
    shouldPlaySuccessSound?: boolean;
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>;
    rules: OnyxCollection<OnyxTypes.Rule>;
    isChatIOUReportArchived: boolean;
};

type PayMoneyRequestData = {
    params: PayMoneyRequestParams & Partial<PayInvoiceParams>;
    onyxData: OnyxData<
        | typeof ONYXKEYS.NVP_ACTIVE_POLICY_ID
        | typeof ONYXKEYS.COLLECTION.REPORT
        | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
        | typeof ONYXKEYS.NVP_LAST_PAYMENT_METHOD
        | typeof ONYXKEYS.COLLECTION.TRANSACTION
        | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        | BuildPolicyDataKeys
    >;
};

type PayMoneyRequestFunctionParams = {
    paymentType: PaymentMethodType;
    chatReport: OnyxTypes.Report;
    iouReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions: OnyxTypes.Transaction[];
    introSelected: OnyxEntry<OnyxTypes.IntroSelected>;
    currentUserAccountID: number;
    currentUserLogin: string;
    userBillingGracePeriodEnds: OnyxCollection<OnyxTypes.BillingGraceEndPeriod>;
    paymentPolicyID?: string;
    full?: boolean;
    activePolicy?: OnyxEntry<OnyxTypes.Policy>;
    policy?: OnyxEntry<OnyxTypes.Policy>;
    chatReportPolicy: OnyxEntry<OnyxTypes.Policy>;
    isASAPSubmitBetaEnabled: boolean;
    isSelfTourViewed: boolean | undefined;
    conciergeChat: OnyxEntry<OnyxTypes.Report>;
    amountOwed: OnyxEntry<number>;
    ownerBillingGracePeriodEnd?: OnyxEntry<number>;
    methodID?: number;
    isWiseReimbursementsBetaEnabled: boolean;
    onPaid?: () => void;
    additionalOnyxData?: AdditionalPayOnyxData;
    shouldPlaySuccessSound?: boolean;
    delegateAccountID: number | undefined;
    chatReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    isFallbackChatReport?: boolean;
    bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>;
    rules: OnyxCollection<OnyxTypes.Rule>;
    isChatIOUReportArchived: boolean;
    personalDetailsByLogins: PersonalDetailsByLogin;

    /** The Wise quote the admin confirmed */
    wiseQuoteID?: string;

    /** True when the admin paid from the Wise quote modal, so a rejection doesn't reopen the quote */
    isPaidFromWiseQuote?: boolean;
};

type MarkReportPaymentReceivedFunctionParams = {
    chatReport: OnyxEntry<OnyxTypes.Report>;
    iouReport: OnyxEntry<OnyxTypes.Report>;
    currentUserAccountID: number;
    currentUserEmail: string;
    chatReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    isTrackIntentUser: boolean | undefined;
    allTransactionViolations: OnyxCollection<OnyxTypes.TransactionViolations>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    isChatReportArchived: boolean;
};

function getPayMoneyRequestParams({
    initialChatReport,
    iouReport,
    iouReportTransactions,
    recipient,
    paymentMethodType,
    full,
    reportPolicy,
    payAsBusiness,
    bankAccountID,
    bankAccountList,
    currentUserAccountIDParam,
    currentUserEmailParam,
    introSelected,
    paymentPolicyID,
    lastUsedPaymentMethod,
    existingB2BInvoiceReport,
    activePolicy,
    conciergeChat,
    isASAPSubmitBetaEnabled,
    isSelfTourViewed,
    defaultWorkspaceName,
    currentUserLocalCurrency,
    delegateAccountID,
    chatReportActions,
    isTrackIntentUser,
    getCurrencyDecimals,
    isFallbackChatReport,
    rules,
    isWisePayment = false,
    isChatIOUReportArchived,
    personalDetailsByLogins,
}: {
    initialChatReport: OnyxTypes.Report;
    iouReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions: OnyxTypes.Transaction[];
    recipient: Participant;
    paymentMethodType: PaymentMethodType;
    full: boolean;
    reportPolicy?: OnyxEntry<OnyxTypes.Policy>;
    payAsBusiness?: boolean;
    bankAccountID?: number;
    paymentPolicyID?: string | undefined;
    lastUsedPaymentMethod?: OnyxTypes.LastPaymentMethodType;
    existingB2BInvoiceReport?: OnyxEntry<OnyxTypes.Report>;
    activePolicy?: OnyxEntry<OnyxTypes.Policy>;
    conciergeChat: OnyxEntry<OnyxTypes.Report>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    introSelected?: OnyxEntry<OnyxTypes.IntroSelected>;
    isASAPSubmitBetaEnabled: boolean;
    isSelfTourViewed: boolean | undefined;
    defaultWorkspaceName?: string;
    currentUserLocalCurrency: string | undefined;
    delegateAccountID: number | undefined;
    chatReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    isFallbackChatReport?: boolean;
    bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>;
    rules: OnyxCollection<OnyxTypes.Rule>;
    isChatIOUReportArchived: boolean;
    personalDetailsByLogins: PersonalDetailsByLogin | undefined;

    /** Whether the backend pays the report through Wise, which keeps the paid report waiting until the transfer completes */
    isWisePayment?: boolean;
}): PayMoneyRequestData {
    // TODO: https://github.com/Expensify/App/issues/66512
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    const allTransactionViolations = getAllTransactionViolations();

    const isInvoiceReport = isInvoiceReportReportUtils(iouReport);
    let payerPolicyID = activePolicy?.id;
    let chatReport = initialChatReport;
    let policyParams = {};
    const onyxData: OnyxData<
        | typeof ONYXKEYS.NVP_ACTIVE_POLICY_ID
        | typeof ONYXKEYS.COLLECTION.REPORT
        | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
        | typeof ONYXKEYS.NVP_LAST_PAYMENT_METHOD
        | typeof ONYXKEYS.COLLECTION.TRANSACTION
        | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        | BuildPolicyDataKeys
    > = {
        optimisticData: [],
        successData: [],
        failureData: [],
    };
    const shouldCreatePolicy = (!activePolicy || !isPolicyAdmin(activePolicy) || !isPaidGroupPolicy(activePolicy)) && defaultWorkspaceName;

    if (isIndividualInvoiceRoom(chatReport) && payAsBusiness && shouldCreatePolicy) {
        payerPolicyID = generatePolicyID();
        const {
            optimisticData: policyOptimisticData,
            failureData: policyFailureData,
            successData: policySuccessData,
            params,
        } = buildPolicyData({
            policyOwner: {email: currentUserEmailParam, accountID: currentUserAccountIDParam},
            policyName: defaultWorkspaceName,
            makeMeAdmin: true,
            policyID: payerPolicyID,
            currency: currentUserLocalCurrency,
            currentUserAccountIDParam: currentUserAccountIDParam ?? CONST.DEFAULT_NUMBER_ID,
            currentUserEmailParam: currentUserEmailParam ?? '',
            introSelected,
            activePolicy,
            conciergeChat,
            companySize: getIntroSelectedCompanySize(introSelected),
            isSelfTourViewed,
            delegateAccountID,
            // This workspace is created by the invoice payment command, which does not apply CreatePolicy's
            // paid-workspace check, so the #admins room keeps starting out pinned here.
            hasOwnedPaidPolicy: undefined,
        });
        const {adminsChatReportID, adminsCreatedReportActionID, expenseChatReportID, expenseCreatedReportActionID, customUnitRateID, customUnitID, ownerEmail, policyName} = params;

        policyParams = {
            policyID: payerPolicyID,
            adminsChatReportID,
            adminsCreatedReportActionID,
            expenseChatReportID,
            expenseCreatedReportActionID,
            customUnitRateID,
            customUnitID,
            ownerEmail,
            policyName,
        };

        onyxData.optimisticData?.push(...(policyOptimisticData ?? []), {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_ACTIVE_POLICY_ID, value: payerPolicyID});
        onyxData.successData?.push(...(policySuccessData ?? []));
        onyxData.failureData?.push(...(policyFailureData ?? []), {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_ACTIVE_POLICY_ID, value: activePolicy?.id ?? null});
    }

    let isEffectiveChatReportArchived = isChatIOUReportArchived;
    if (isIndividualInvoiceRoom(chatReport) && payAsBusiness && existingB2BInvoiceReport) {
        chatReport = existingB2BInvoiceReport;
        // getParticipantsInvoiceReport skips archived invoice rooms, so existingB2BInvoiceReport is never archived.
        isEffectiveChatReportArchived = false;
    }

    const unheldReimbursableTotal = getUnheldReimbursableTotal(iouReport);
    let total = getReimbursableTotal(iouReport);
    if (hasHeldExpensesReportUtils(iouReportTransactions) && !full && !!unheldReimbursableTotal) {
        total = unheldReimbursableTotal;
    }

    const shouldMoveScanFailedTransactions = !!full && isExpenseReport(iouReport) && shouldSplitScanFailedTransactions(iouReportTransactions, iouReport);

    // Store the masked account actually paid with on the action itself, so every viewer resolves the same account.
    // The paying admin may not be the workspace payer, so the account can be their own (looked up in `bankAccountList`)
    // rather than the policy's ACH account. We fall back to the policy account when it is the one being used.
    const paidWithBankAccount = bankAccountID ? bankAccountList?.[bankAccountID] : undefined;
    const paidAccountNumber =
        paidWithBankAccount?.accountData?.accountNumber ?? (bankAccountID === reportPolicy?.achAccount?.bankAccountID ? reportPolicy?.achAccount?.accountNumber : undefined);

    const optimisticIOUReportAction = buildOptimisticIOUReportAction({
        type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
        amount: isExpenseReport(iouReport) ? -total : total,
        currency: iouReport?.currency ?? '',
        comment: '',
        participants: [recipient],
        transactionID: '',
        paymentType: paymentMethodType,
        iouReportID: iouReport?.reportID,
        isSettlingUp: true,
        payAsBusiness,
        bankAccountID,
        accountNumber: paidAccountNumber,
        delegateAccountIDParam: delegateAccountID,
        getCurrencyDecimals,
    });

    // In some instances, the report preview action might not be available to the payer (only whispered to the requestor)
    // hence we need to make the updates to the action safely.
    let optimisticReportPreviewAction = null;
    const reportPreviewAction = getReportPreviewReportAction(chatReport.reportID, iouReport?.reportID, chatReportActions);
    if (reportPreviewAction) {
        optimisticReportPreviewAction = updateReportPreview(iouReport, reportPreviewAction, getCurrencyDecimals, true);
    }
    let optimisticNextStep = null;
    if (isWisePayment) {
        optimisticNextStep = buildOptimisticWaitingForPaymentNextStep();
    } else if (!isInvoiceReport) {
        // A paid report has no next approver, so personalDetailsByLogins isn't needed.
        optimisticNextStep = buildOptimisticNextStep({
            report: iouReport,
            predictedNextStatus: CONST.REPORT.STATUS_NUM.REIMBURSED,
            isTrackIntentUser,
            rules,
            personalDetailsByLogins: undefined,
        });
    }

    const optimisticChatReport = {
        ...chatReport,
        lastReadTime: DateUtils.getDBTime(),
        hasOutstandingChildRequest: hasOutstandingChildRequest(
            chatReport,
            iouReport?.reportID,
            currentUserEmailParam,
            currentUserAccountIDParam,
            allTransactionViolations,
            undefined,
            isEffectiveChatReportArchived,
            getAllReportNameValuePairs(),
        ),
        iouReportID: null,
        lastMessageText: getReportActionText(optimisticIOUReportAction),
        lastMessageHtml: getReportActionHtml(optimisticIOUReportAction),
    };
    if (isIndividualInvoiceRoom(chatReport) && payAsBusiness && payerPolicyID) {
        optimisticChatReport.invoiceReceiver = {
            type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS,
            policyID: payerPolicyID,
        };
    }

    if (!isFallbackChatReport) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
            value: optimisticChatReport,
        });
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
            value: chatReport,
        });
    }

    onyxData.optimisticData?.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
            value: {
                [optimisticIOUReportAction.reportActionID]: {
                    ...(optimisticIOUReportAction as OnyxTypes.ReportAction),
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
            value: {
                lastMessageText: getReportActionText(optimisticIOUReportAction),
                lastMessageHtml: getReportActionHtml(optimisticIOUReportAction),
                lastVisibleActionCreated: optimisticIOUReportAction.created,
                hasOutstandingChildRequest: false,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                pendingFields: {
                    preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    partial: full ? null : CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
                nextStep: optimisticNextStep,
                errors: null,
            },
        },
    );

    if (iouReport?.policyID) {
        const prevLastUsedPaymentMethod = lastUsedPaymentMethod?.lastUsed?.name;
        const usedPaymentOption = paymentPolicyID ?? paymentMethodType;

        const optimisticLastPaymentMethod = {
            [iouReport.policyID]: {
                ...(iouReport.type ? {[iouReport.type]: {name: usedPaymentOption}} : {}),
                ...(isInvoiceReport ? {invoice: {name: paymentMethodType, bankAccountID}} : {}),
                lastUsed: {
                    name: prevLastUsedPaymentMethod !== usedPaymentOption && !!prevLastUsedPaymentMethod ? prevLastUsedPaymentMethod : usedPaymentOption,
                },
            },
        };

        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_LAST_PAYMENT_METHOD,
            value: optimisticLastPaymentMethod,
        });
    }

    onyxData.successData?.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
            value: {
                pendingFields: {
                    preview: null,
                    reimbursed: null,
                    partial: null,
                    nextStep: null,
                },
                errors: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
            value: {
                [optimisticIOUReportAction.reportActionID]: {
                    pendingAction: null,
                },
            },
        },
    );

    onyxData.failureData?.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
            value: {
                [optimisticIOUReportAction.reportActionID]: {
                    // Same key as the preview copy below, so dismissing this one clears that one too.
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.other', CONST.IOU.PAY_FAILURE_PREVIEW_ERROR_KEY),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
            value: {
                ...iouReport,
            },
        },
    );

    // In case the report preview action is loaded locally, let's update it.
    if (optimisticReportPreviewAction) {
        // Mirror the error onto the chat's preview, which the payer can still reach once the paid report is gone.
        // An IOU report only ever hangs off a one-on-one chat, so workspace expense reports are untouched.
        const shouldMirrorPayFailure = isIOUReport(iouReport);
        // Clear our own previous failure so a retry does not keep showing a stale RBR. Only when one is there, or
        // the merge would leave an empty errors object behind, which reads as truthy to other consumers.
        const hasStalePayFailure = shouldMirrorPayFailure && CONST.IOU.PAY_FAILURE_PREVIEW_ERROR_KEY in (optimisticReportPreviewAction.errors ?? {});
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`,
            value: {
                [optimisticReportPreviewAction.reportActionID]: hasStalePayFailure
                    ? {...optimisticReportPreviewAction, errors: {[CONST.IOU.PAY_FAILURE_PREVIEW_ERROR_KEY]: null}}
                    : optimisticReportPreviewAction,
            },
        });
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`,
            value: {
                [optimisticReportPreviewAction.reportActionID]: {
                    created: optimisticReportPreviewAction.created,
                    // Only shown once the preview is deleted, see getVisibleReportActionErrors.
                    ...(shouldMirrorPayFailure ? {errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.payFailedExpenseDeleted', CONST.IOU.PAY_FAILURE_PREVIEW_ERROR_KEY)} : {}),
                },
            },
        });
    }

    // Optimistically unhold all transactions if we pay all requests
    if (full) {
        for (const transaction of iouReportTransactions) {
            onyxData.optimisticData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: {
                    comment: {
                        hold: null,
                    },
                },
            });
            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: {
                    comment: {
                        hold: transaction.comment?.hold,
                    },
                },
            });
        }

        const optimisticTransactionViolations: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = iouReportTransactions.map(({transactionID}) => {
            return {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                value: null,
            };
        });
        onyxData.optimisticData?.push(...optimisticTransactionViolations);

        const failureTransactionViolations: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = iouReportTransactions.map(({transactionID}) => {
            const violations = allTransactionViolations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`] ?? [];
            return {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                value: violations,
            };
        });
        onyxData.failureData?.push(...failureTransactionViolations);
    }

    let optimisticHoldReportID;
    let optimisticHoldActionID;
    let optimisticHoldReportExpenseActionIDs;
    if (!full || shouldMoveScanFailedTransactions) {
        const holdReportOnyxData = getReportFromHoldRequestsOnyxData({
            chatReport,
            iouReport,
            recipient,
            policy: reportPolicy,
            isASAPSubmitBetaEnabled,
            delegateAccountID,
            getCurrencyDecimals,
            shouldMoveHeldTransactions: !full,
            shouldMoveScanFailedTransactions,
            rules,
            personalDetailsByLogins,
            iouReportTransactions,
        });

        onyxData.optimisticData?.push(...holdReportOnyxData.optimisticData);
        onyxData.successData?.push(...holdReportOnyxData.successData);
        onyxData.failureData?.push(...holdReportOnyxData.failureData);
        optimisticHoldReportID = holdReportOnyxData.optimisticHoldReportID;
        optimisticHoldActionID = holdReportOnyxData.optimisticHoldActionID;
        optimisticHoldReportExpenseActionIDs = JSON.stringify(holdReportOnyxData.optimisticHoldReportExpenseActionIDs);
    }

    return {
        params: {
            iouReportID: iouReport?.reportID,
            chatReportID: chatReport.reportID,
            reportActionID: optimisticIOUReportAction.reportActionID,
            paymentMethodType,
            full,
            amount: Math.abs(total),
            optimisticHoldReportID,
            optimisticHoldActionID,
            optimisticHoldReportExpenseActionIDs,
            ...(bankAccountID != null ? {bankAccountID} : {}),
            ...policyParams,
        },
        onyxData,
    };
}

/**
 * Cancels a P2P "send money" wallet payment that is waiting for the receiver to set up their wallet. The
 * sender (payer) can do this while the payment is held; it returns the held funds. These reports have no
 * policy, approval flow, or next step, so we only reverse the optimistic IOU report state.
 */
function cancelSendMoneyPayment(
    iouReport: OnyxTypes.Report,
    chatReport: OnyxTypes.Report,
    currentUserAccountIDParam: number,
    waitingOnEmployeeBankAccount: OnyxTypes.ReportNameValuePairs['expensify_waitingOnEmployeeBankAccount'],
) {
    const optimisticIOUCancelAction = buildOptimisticCancelPaymentReportAction(iouReport.reportID, -(iouReport.total ?? 0), iouReport.currency ?? '', currentUserAccountIDParam);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
            value: {
                [optimisticIOUCancelAction.reportActionID]: optimisticIOUCancelAction as OnyxTypes.ReportAction,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
            value: {
                isCancelledIOU: true,
                // These reports belong to the sender's personal policy, which approves optionally, so cancelling
                // returns the report to submitted and closed rather than approved.
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                lastVisibleActionCreated: optimisticIOUCancelAction.created,
                lastMessageText: getReportActionText(optimisticIOUCancelAction),
                lastMessageHtml: getReportActionHtml(optimisticIOUCancelAction),
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReport.reportID}`,
            value: {
                // eslint-disable-next-line @typescript-eslint/naming-convention -- Auth stores this NVP under the key expensify_waitingOnEmployeeBankAccount
                expensify_waitingOnEmployeeBankAccount: null,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
            value: {
                [optimisticIOUCancelAction.reportActionID]: {
                    pendingAction: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
            value: {
                [optimisticIOUCancelAction.reportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.other'),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
            value: {
                isCancelledIOU: false,
                stateNum: iouReport.stateNum,
                statusNum: iouReport.statusNum,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReport.reportID}`,
            value: {
                // eslint-disable-next-line @typescript-eslint/naming-convention -- Auth stores this NVP under the key expensify_waitingOnEmployeeBankAccount
                expensify_waitingOnEmployeeBankAccount: waitingOnEmployeeBankAccount ?? null,
            },
        },
    ];

    API.write(
        WRITE_COMMANDS.CANCEL_PAYMENT,
        {
            iouReportID: iouReport.reportID,
            chatReportID: chatReport.reportID,
            managerAccountID: iouReport.managerID ?? CONST.DEFAULT_NUMBER_ID,
            reportActionID: optimisticIOUCancelAction.reportActionID,
        },
        {optimisticData, successData, failureData},
    );

    notifyNewAction(iouReport.reportID, undefined, true);
}

// eslint-disable-next-line @typescript-eslint/max-params -- The waiting-on-bank-account rNVP is passed in so the failure data can restore it
function cancelPayment(
    expenseReport: OnyxEntry<OnyxTypes.Report>,
    chatReport: OnyxEntry<OnyxTypes.Report>,
    policy: OnyxEntry<OnyxTypes.Policy>,
    isASAPSubmitBetaEnabled: boolean,
    currentUserAccountIDParam: number,
    currentUserEmailParam: string,
    hasViolations: boolean,
    isTrackIntentUser: boolean | undefined,
    rules: OnyxCollection<OnyxTypes.Rule>,
    waitingOnEmployeeBankAccount: OnyxTypes.ReportNameValuePairs['expensify_waitingOnEmployeeBankAccount'],
    personalDetailsByLogins?: PersonalDetailsByLogin,
) {
    if (isEmptyObject(expenseReport)) {
        return;
    }

    // A P2P "send money" payment waiting for the receiver to set up their wallet has no policy, approval
    // flow, or next step, so it is cancelled through a simplified path that just reverses the optimistic IOU
    // report state and lets the backend return the held funds. Other IOU reports (e.g. a money request paid
    // elsewhere) keep using the standard path below.
    if (isIOUReport(expenseReport) && !!waitingOnEmployeeBankAccount) {
        if (!chatReport) {
            return;
        }
        cancelSendMoneyPayment(expenseReport, chatReport, currentUserAccountIDParam, waitingOnEmployeeBankAccount);
        return;
    }

    // Older bills can still have a workspace chat, but a bill is never the chat's expense report, so the chat must stay as it is.
    const chatReportToUpdate = isBillReport(expenseReport) ? undefined : chatReport;

    // Auth saves a payment in flight on the vendor's invoice with the action ID that we send, and adds a separate cancellation action to the bill.
    const isCancelingInFlightBillPayment = isBillReport(expenseReport) && expenseReport.stateNum === CONST.REPORT.STATE_NUM.BILLING;

    // Prefer the freshly computed reimbursableTotal over deriving from the (sometimes stale) stored total.
    const optimisticReportAction = buildOptimisticCancelPaymentReportAction(
        expenseReport.reportID,
        -getReimbursableTotal(expenseReport),
        expenseReport.currency ?? '',
        currentUserAccountIDParam,
    );
    const approvalMode = policy?.approvalMode ?? CONST.POLICY.APPROVAL_MODE.BASIC;

    const expenseReportActions = getAllReportActions(expenseReport.reportID);

    const isOptionalApprovalMode = approvalMode === CONST.POLICY.APPROVAL_MODE.OPTIONAL;

    // Auth treats only an Approved and Paid report as paid elsewhere. For any other report it cancels the ACH payment,
    // which leaves the report Submitted and Closed on a policy with optional approval. A bill goes back to Submitted and
    // Closed in both cases. An expense report paid elsewhere on a policy with optional approval and instant submit goes
    // back to Outstanding (Submitted and Submitted). Submit policies cannot approve or close reports, so Auth restores
    // any standing approval from the report's history and sends any other report back to Outstanding.
    const isSettledElsewhere = !waitingOnEmployeeBankAccount && isReportManuallyReimbursed(expenseReport);
    let stateNum: ValueOf<typeof CONST.REPORT.STATE_NUM> = CONST.REPORT.STATE_NUM.APPROVED;
    let statusNum: ValueOf<typeof CONST.REPORT.STATUS_NUM> = CONST.REPORT.STATUS_NUM.APPROVED;
    if (isSubmitPolicy(policy)) {
        const latestApprovalAction = getLatestStandingApprovalAction(Object.values(expenseReportActions));
        if (!latestApprovalAction) {
            stateNum = CONST.REPORT.STATE_NUM.SUBMITTED;
            statusNum = CONST.REPORT.STATUS_NUM.SUBMITTED;
        } else {
            statusNum = latestApprovalAction.actionName === CONST.REPORT.ACTIONS.TYPE.APPROVED ? CONST.REPORT.STATUS_NUM.APPROVED : CONST.REPORT.STATUS_NUM.CLOSED;
        }
    } else if (isOptionalApprovalMode) {
        const isUnsettledOnInstantSubmit = isSettledElsewhere && !isBillReport(expenseReport) && isInstantSubmitEnabled(policy);
        stateNum = isBillReport(expenseReport) || !isSettledElsewhere || isUnsettledOnInstantSubmit ? CONST.REPORT.STATE_NUM.SUBMITTED : CONST.REPORT.STATE_NUM.APPROVED;
        statusNum = isUnsettledOnInstantSubmit ? CONST.REPORT.STATUS_NUM.SUBMITTED : CONST.REPORT.STATUS_NUM.CLOSED;
    }

    // For OPTIONAL approval mode with a connected bank account, the next step shows waiting to pay, so pass SUBMITTED
    // to buildOptimisticNextStep. Without a bank account, Auth shows waiting to fix issues when an instant submit
    // report has violations and no further action otherwise.
    const hasConnectedBankAccount = !!policy?.achAccount?.accountNumber;
    const shouldShowFixViolationsNextStep = statusNum === CONST.REPORT.STATUS_NUM.SUBMITTED && hasViolations && isInstantSubmitEnabled(policy) && !isASAPSubmitBetaEnabled;
    let predictedNextStatus = statusNum;
    if (isOptionalApprovalMode) {
        predictedNextStatus = hasConnectedBankAccount || shouldShowFixViolationsNextStep ? CONST.REPORT.STATUS_NUM.SUBMITTED : CONST.REPORT.STATUS_NUM.CLOSED;
    }

    // A Submit report goes to the recipient the submitter picked, which can differ from the workspace's approval chain,
    // so an Outstanding report keeps waiting on its current manager.
    const nextApproverID = isSubmitPolicy(policy) && statusNum === CONST.REPORT.STATUS_NUM.SUBMITTED ? expenseReport.managerID : undefined;

    const optimisticNextStep = buildOptimisticNextStep({
        report: expenseReport,
        predictedNextStatus,
        bypassNextApproverID: nextApproverID,
        policy,
        currentUserAccountIDParam,
        currentUserEmailParam,
        hasViolations,
        isASAPSubmitBetaEnabled,
        isTrackIntentUser,
        rules,
        personalDetailsByLogins,
    });
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
            value: {
                [optimisticReportAction.reportActionID]: {
                    ...(optimisticReportAction as OnyxTypes.ReportAction),
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                ...expenseReport,
                canCancelReimbursement: false,
                lastVisibleActionCreated: optimisticReportAction?.created,
                lastMessageText: getReportActionText(optimisticReportAction),
                lastMessageHtml: getReportActionHtml(optimisticReportAction),
                stateNum,
                statusNum,
                isCancelledIOU: true,
                nextStep: optimisticNextStep,
                pendingFields: {
                    reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport.reportID}`,
            value: {
                // eslint-disable-next-line @typescript-eslint/naming-convention -- Auth stores this NVP under the key expensify_waitingOnEmployeeBankAccount
                expensify_waitingOnEmployeeBankAccount: null,
            },
        },
    ];

    if (chatReportToUpdate) {
        const iouReportActions = chatReportToUpdate.iouReportID ? getAllReportActions(chatReportToUpdate.iouReportID) : {};
        const iouCreatedAction = Object.values(iouReportActions).find((action) => isCreatedAction(action));
        const expenseCreatedAction = Object.values(expenseReportActions).find((action) => isCreatedAction(action));
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReportToUpdate.reportID}`,
            value: {
                // The report created later will become the iouReportID of the chat report
                iouReportID: (iouCreatedAction?.created ?? '') > (expenseCreatedAction?.created ?? '') ? chatReportToUpdate.iouReportID : expenseReport.reportID,
            },
        });
    }

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                pendingFields: {
                    reimbursed: null,
                    nextStep: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
            value: {
                // Auth's own cancellation action replaces the optimistic one, so keeping it would show the cancellation twice.
                [optimisticReportAction.reportActionID]: isCancelingInFlightBillPayment ? null : {pendingAction: null},
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
            value: {
                [optimisticReportAction.reportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.other'),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                // A payment that waits on the vendor's bank account isn't reimbursed yet, so restore the report's own status and next step.
                stateNum: expenseReport.stateNum,
                statusNum: expenseReport.statusNum,
                canCancelReimbursement: expenseReport.canCancelReimbursement,
                isCancelledIOU: false,
                nextStep: expenseReport.nextStep ?? null,
                pendingFields: {
                    reimbursed: null,
                    nextStep: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport.reportID}`,
            value: {
                // eslint-disable-next-line @typescript-eslint/naming-convention -- Auth stores this NVP under the key expensify_waitingOnEmployeeBankAccount
                expensify_waitingOnEmployeeBankAccount: waitingOnEmployeeBankAccount ?? null,
            },
        },
    ];

    if (expenseReport.parentReportID && expenseReport.parentReportActionID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.parentReportID}`,
            value: {
                [expenseReport.parentReportActionID]: {
                    childStateNum: stateNum,
                    childStatusNum: statusNum,
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.parentReportID}`,
            value: {
                [expenseReport.parentReportActionID]: {
                    childStateNum: expenseReport.stateNum,
                    childStatusNum: expenseReport.statusNum,
                },
            },
        });
    }

    if (chatReportToUpdate?.reportID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReportToUpdate.reportID}`,
            value: {
                iouReportID: expenseReport.reportID,
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReportToUpdate.reportID}`,
            value: {
                hasOutstandingChildRequest: chatReportToUpdate.hasOutstandingChildRequest,
                iouReportID: chatReportToUpdate.iouReportID,
            },
        });
    }

    API.write(
        WRITE_COMMANDS.CANCEL_PAYMENT,
        {
            iouReportID: expenseReport.reportID,
            ...(chatReportToUpdate ? {chatReportID: chatReportToUpdate.reportID} : {}),
            managerAccountID: expenseReport.managerID ?? CONST.DEFAULT_NUMBER_ID,
            reportActionID: optimisticReportAction.reportActionID,
        },
        {optimisticData, successData, failureData},
    );

    notifyNewAction(expenseReport.reportID, undefined, true);
}

/**
 * Completes onboarding for invite link flow based on the selected payment option
 *
 * @param paymentSelected based on which we choose the onboarding choice and concierge message
 */
function completePaymentOnboarding(
    paymentSelected: ValueOf<typeof CONST.PAYMENT_SELECTED>,
    introSelected: OnyxEntry<OnyxTypes.IntroSelected>,
    isSelfTourViewed: boolean | undefined,
    currentUserAccountID: number,
    conciergeChat: OnyxEntry<OnyxTypes.Report>,
    delegateAccountID: number | undefined,
    adminsChatReportID?: string,
    onboardingPolicyID?: string,
) {
    const isInviteOnboardingComplete = introSelected?.isInviteOnboardingComplete ?? false;

    if (isInviteOnboardingComplete || !introSelected?.choice || !introSelected?.inviteType) {
        return;
    }

    const personalDetailsListValues = Object.values(getPersonalDetailsForAccountIDs(currentUserAccountID ? [currentUserAccountID] : [], getAllPersonalDetails()));
    const personalDetails = personalDetailsListValues.at(0);

    let onboardingPurpose = introSelected?.choice;
    if (introSelected?.inviteType === CONST.ONBOARDING_INVITE_TYPES.IOU && paymentSelected === CONST.IOU.PAYMENT_SELECTED.BBA) {
        onboardingPurpose = CONST.ONBOARDING_CHOICES.MANAGE_TEAM;
    }

    if (introSelected?.inviteType === CONST.ONBOARDING_INVITE_TYPES.INVOICE && paymentSelected !== CONST.IOU.PAYMENT_SELECTED.BBA) {
        onboardingPurpose = CONST.ONBOARDING_CHOICES.CHAT_SPLIT;
    }
    const {onboardingMessages} = getOnboardingMessages();

    completeOnboarding({
        engagementChoice: onboardingPurpose,
        onboardingMessage: onboardingMessages[onboardingPurpose],
        firstName: personalDetails?.firstName,
        lastName: personalDetails?.lastName,
        adminsChatReportID,
        onboardingPolicyID,
        paymentSelected,
        wasInvited: true,
        companySize: getIntroSelectedCompanySize(introSelected),
        introSelected,
        isSelfTourViewed,
        conciergeChat,
        currentUserAccountID,
        delegateAccountID,
    });
}

/**
 * Returns the paying bank account when the payment must wait for global reimbursements onboarding, so payMoneyRequest opens the onboarding instead of paying.
 * The backend flags the reports that go through global reimbursements on their waiting-to-pay next step, because only it knows the submitter's deposit account.
 * The flag describes a payment from the workspace reimbursement account only, so a payment from any other account is left to the backend.
 */
function getBankAccountToSetUpBeforePaying({
    paymentType,
    iouReport,
    policy,
    methodID,
    bankAccountList,
    isWiseReimbursementsBetaEnabled,
}: Pick<PayMoneyRequestFunctionParams, 'paymentType' | 'iouReport' | 'policy' | 'methodID' | 'bankAccountList' | 'isWiseReimbursementsBetaEnabled'>): OnyxTypes.BankAccount | undefined {
    if (!isWiseReimbursementsBetaEnabled || paymentType !== CONST.IOU.PAYMENT_TYPE.VBBA || !methodID || !iouReport?.nextStep?.requiresGlobalReimbursement) {
        return undefined;
    }
    if (methodID !== policy?.achAccount?.bankAccountID) {
        return undefined;
    }
    const bankAccount = bankAccountList?.[methodID];
    return shouldSetUpGlobalReimbursementsBeforePaying(bankAccount) ? bankAccount : undefined;
}

/**
 * Whether the backend may still reject this payment until the paying account is set up for global reimbursements.
 * The pre-check above can't catch every such payment, because only the backend knows the submitter's deposit account.
 * For a payment from the workspace reimbursement account the next step flag already answers, and the pre-check stops every payment it flags.
 */
function canGlobalReimbursementsRejectPayment(
    params: Pick<PayMoneyRequestFunctionParams, 'paymentType' | 'iouReport' | 'policy' | 'methodID' | 'bankAccountList' | 'isWiseReimbursementsBetaEnabled'>,
): boolean {
    if (params.iouReport?.nextStep && !!params.methodID && params.methodID === params.policy?.achAccount?.bankAccountID) {
        return false;
    }
    return shouldSetUpGlobalReimbursementsBeforePaying(getBusinessBankAccountForPayment(params));
}

/**
 * Holds the optimistic payment back until the backend answers. Showing the report as paid and then rolling it back on a global reimbursements
 * rejection makes it drop out of the lists and come back, so the report only shows a loading state while the payment is in flight.
 * On success the response carries the paid report, and only the last used payment method, which the backend doesn't send back, is saved.
 * On failure the optimistic data is applied before the failure data, so a failure ends in the same state it would after an optimistic
 * payment, and the failure data never merges errors into report actions that don't exist.
 */
function holdOptimisticPayOnyxDataUntilResponse<TKey extends OnyxKey>(onyxData: OnyxData<TKey>, iouReportID: string): OnyxData<TKey> {
    const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${iouReportID}` as const;
    const loadingStateOnyxData: AdditionalPayOnyxData = {
        optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key: loadingStateKey, value: {isActionLoading: true}}],
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key: loadingStateKey, value: {isActionLoading: false}}],
        failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: loadingStateKey, value: {isActionLoading: false}}],
    };
    const heldOnyxData: OnyxData<TKey> = {
        ...onyxData,
        optimisticData: [],
        successData: [...(onyxData.successData ?? []), ...(onyxData.optimisticData ?? []).filter((update) => update.key === ONYXKEYS.NVP_LAST_PAYMENT_METHOD)],
        failureData: [...(onyxData.optimisticData ?? []), ...(onyxData.failureData ?? [])],
    };
    return mergeAdditionalPayOnyxData(heldOnyxData, loadingStateOnyxData);
}

function payMoneyRequest(params: PayMoneyRequestFunctionParams) {
    const {
        paymentType,
        chatReport,
        iouReport,
        iouReportTransactions,
        introSelected,
        currentUserAccountID,
        currentUserLogin,
        paymentPolicyID,
        userBillingGracePeriodEnds,
        full = true,
        activePolicy,
        policy,
        chatReportPolicy,
        isASAPSubmitBetaEnabled,
        isSelfTourViewed,
        conciergeChat,
        amountOwed,
        ownerBillingGracePeriodEnd,
        methodID,
        isWiseReimbursementsBetaEnabled,
        onPaid,
        additionalOnyxData,
        shouldPlaySuccessSound = true,
        delegateAccountID,
        chatReportActions,
        isTrackIntentUser,
        getCurrencyDecimals,
        isFallbackChatReport,
        rules,
        bankAccountList,
        isChatIOUReportArchived,
        wiseQuoteID,
        isPaidFromWiseQuote,
        personalDetailsByLogins,
    } = params;
    const policyForBillingRestriction = chatReportPolicy ?? (policy?.id === chatReport.policyID ? policy : undefined);
    if (
        chatReport.policyID &&
        policyForBillingRestriction &&
        shouldRestrictUserBillableActions(policyForBillingRestriction, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)
    ) {
        Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(chatReport.policyID));
        return;
    }

    // The backend rejects this payment until the account is set up for global reimbursements, so open the onboarding right away instead of showing an optimistic payment
    const bankAccountToSetUp = getBankAccountToSetUpBeforePaying({paymentType, iouReport, policy, methodID, bankAccountList, isWiseReimbursementsBetaEnabled});
    if (methodID && bankAccountToSetUp) {
        showEnableGlobalReimbursementsModal({bankAccountID: methodID, bankCountry: bankAccountToSetUp.bankCountry, bankCurrency: bankAccountToSetUp.bankCurrency});
        return;
    }

    const paymentSelected = paymentType === CONST.IOU.PAYMENT_TYPE.VBBA ? CONST.IOU.PAYMENT_SELECTED.BBA : CONST.IOU.PAYMENT_SELECTED.PBA;
    completePaymentOnboarding(paymentSelected, introSelected, isSelfTourViewed, currentUserAccountID, conciergeChat, delegateAccountID);

    const paymentAccountParams = {paymentType, iouReport, policy, methodID, bankAccountList, isWiseReimbursementsBetaEnabled};
    const recipient = {accountID: iouReport?.ownerAccountID ?? CONST.DEFAULT_NUMBER_ID};
    const {params: payMoneyRequestParams, onyxData} = getPayMoneyRequestParams({
        initialChatReport: chatReport,
        iouReport,
        iouReportTransactions,
        recipient,
        paymentMethodType: paymentType,
        full,
        paymentPolicyID,
        activePolicy,
        reportPolicy: policy,
        currentUserAccountIDParam: currentUserAccountID,
        currentUserEmailParam: currentUserLogin,
        // payMoneyRequest never creates a payer workspace (no payAsBusiness branch), so currency and conciergeChat are unused here.
        currentUserLocalCurrency: undefined,
        conciergeChat: undefined,
        isASAPSubmitBetaEnabled,
        isSelfTourViewed,
        bankAccountID: paymentType === CONST.IOU.PAYMENT_TYPE.VBBA ? methodID : undefined,
        bankAccountList,
        delegateAccountID,
        chatReportActions,
        isTrackIntentUser,
        getCurrencyDecimals,
        isFallbackChatReport,
        rules,
        isWisePayment: !!wiseQuoteID || shouldGetWiseQuote(paymentAccountParams),
        isChatIOUReportArchived,
        personalDetailsByLogins,
    });

    // For now, we need to call the PayMoneyRequestWithWallet API since PayMoneyRequest was not updated to work with
    // Expensify Wallets.
    const apiCommand = paymentType === CONST.IOU.PAYMENT_TYPE.EXPENSIFY ? WRITE_COMMANDS.PAY_MONEY_REQUEST_WITH_WALLET : WRITE_COMMANDS.PAY_MONEY_REQUEST;

    // Offline the payment is queued and has to show as paid right away, and a partial payment creates the report for the held expenses optimistically
    const shouldHoldOptimisticPayment = full && !getIsOffline() && !!iouReport?.reportID && canGlobalReimbursementsRejectPayment(paymentAccountParams);
    const paymentOnyxData = shouldHoldOptimisticPayment && iouReport?.reportID ? holdOptimisticPayOnyxDataUntilResponse(onyxData, iouReport.reportID) : onyxData;

    // Wise takes a quote for one transfer only, so the used quote is cleared as soon as the payment starts, even when the payment is held,
    // and a payment retried after a failure asks for a new quote. The failure data restores the report as it was before paying, which can
    // still hold the quote, so the quote is cleared again after it.
    const clearWiseQuoteUpdates: AdditionalPayOnyxData['optimisticData'] =
        wiseQuoteID && iouReport?.reportID
            ? [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, value: {wiseQuote: null, wiseQuoteRequest: null}}]
            : undefined;
    const requestOnyxData = mergeAdditionalPayOnyxData(paymentOnyxData, {optimisticData: clearWiseQuoteUpdates, failureData: clearWiseQuoteUpdates});

    // A held payment may still be rejected, so it doesn't celebrate before the backend answers
    if (!shouldHoldOptimisticPayment) {
        onPaid?.();
        if (shouldPlaySuccessSound) {
            playSound(SOUNDS.SUCCESS);
        }
    }

    // App can't always tell a Wise payment converts currency, so the payment is kept to pay again with a quote if the backend asks for one,
    // unless the admin already paid from the quote, which would reopen it with no end
    if (!wiseQuoteID && !isPaidFromWiseQuote && iouReport?.reportID && getWiseBankAccountForPayment(params)) {
        followPaymentWithoutWiseQuote(iouReport.reportID, params);
    }
    API.write(apiCommand, {...payMoneyRequestParams, wiseQuoteID}, mergeAdditionalPayOnyxData(requestOnyxData, additionalOnyxData));
    notifyNewAction(!full ? (Navigation.getTopmostReportId() ?? iouReport?.reportID) : iouReport?.reportID, undefined, true);
    return payMoneyRequestParams.optimisticHoldReportID;
}

type PayViaABAFunctionParams = {
    reportIDs: string[];
    shouldReimburseHeldTransactions?: boolean;
    introSelected: OnyxEntry<OnyxTypes.IntroSelected>;
    isSelfTourViewed: boolean | undefined;
    currentUserAccountID: number;
    conciergeChat: OnyxEntry<OnyxTypes.Report>;
    delegateAccountID: number | undefined;
    onPaid?: () => void;
};

type ABAFile = {
    fileName: string;
    content: string;
};

/** The reports left out of an ABA file, keyed by why they were left out */
type SkippedABAReportIDs = Record<string, string[]>;

type PayViaABAResult = {
    abaFile: ABAFile;
    skippedReportIDs: SkippedABAReportIDs;
};

type PayViaABAResponse = {
    jsonCode?: number;
    message?: string;
    aba?: string;

    /** Sent as an empty array when no reports were skipped */
    skippedReportIDs?: Record<string, Array<string | number>> | [];
};

/** Keeps the reasons that have reports, so an unexpected shape just means nothing was skipped */
function getSkippedABAReportIDs(skippedReportIDs: PayViaABAResponse['skippedReportIDs']): SkippedABAReportIDs {
    if (!skippedReportIDs || typeof skippedReportIDs !== 'object' || Array.isArray(skippedReportIDs)) {
        return {};
    }
    const skippedReportIDsByReason: SkippedABAReportIDs = {};
    for (const [reason, reportIDs] of Object.entries(skippedReportIDs)) {
        if (Array.isArray(reportIDs) && reportIDs.length > 0) {
            skippedReportIDsByReason[reason] = reportIDs.map(String);
        }
    }
    return skippedReportIDsByReason;
}

/**
 * Reads the ABA file's text and the reports left out of it from the PayViaABA response. The API currently sends the file
 * itself, but soon will send a JSON response with the file's text in `aba`.
 */
async function parsePayViaABAResponse(response: Response): Promise<{content: string; skippedReportIDs: SkippedABAReportIDs}> {
    if (response.headers.get('content-type') !== 'application/json') {
        if (!response.ok) {
            throw new Error('Failed to download the ABA file');
        }
        return response.text().then((content) => ({content, skippedReportIDs: {}}));
    }
    return response.json().then((data: PayViaABAResponse) => {
        if (data.jsonCode !== CONST.JSON_CODE.SUCCESS || data.aba === undefined) {
            throw new HttpsError({message: data.message ?? '', status: String(data.jsonCode ?? '')});
        }
        return {content: data.aba, skippedReportIDs: getSkippedABAReportIDs(data.skippedReportIDs)};
    });
}

/**
 * Gets the ABA file for paying the given reports, leaving it to the caller to save. The backend marks the reports in the
 * file as "paid elsewhere" when it creates it, and also returns the reports it couldn't pay. Rejects with the backend's
 * error when it doesn't send the file.
 */
async function payViaABA(params: PayViaABAFunctionParams): Promise<PayViaABAResult> {
    const {reportIDs, shouldReimburseHeldTransactions = true, introSelected, isSelfTourViewed, currentUserAccountID, conciergeChat, delegateAccountID, onPaid} = params;

    completePaymentOnboarding(CONST.IOU.PAYMENT_SELECTED.BBA, introSelected, isSelfTourViewed, currentUserAccountID, conciergeChat, delegateAccountID);

    const finalParameters = enhanceParameters(WRITE_COMMANDS.PAY_VIA_ABA, {reportIDList: reportIDs.join(','), shouldReimburseHeldTransactions});

    // Matches the file names Classic gives ABA files
    const fileName = reportIDs.length === 1 ? `ABA_Report_${reportIDs.at(0)}.aba` : `ABA_Report_Bulk_${format(new Date(), CONST.DATE.FNS_FORMAT_STRING)}.aba`;

    // The file download doesn't go through the write queue, so we wait for queued writes to reach the server first
    await API.waitForWrites(WRITE_COMMANDS.PAY_VIA_ABA);
    const url = getCommandURL({command: WRITE_COMMANDS.PAY_VIA_ABA});
    const {payloadData, authorizationHeaders} = moveJWTAuthTokenToHeader(url, finalParameters);
    const formData = new FormData();
    for (const [key, value] of Object.entries(payloadData)) {
        formData.append(key, String(value));
    }
    const response = await fetch(url, {
        method: CONST.NETWORK.METHOD.POST,
        body: formData,
        credentials: 'same-origin',
        headers: authorizationHeaders,
    });
    const {content, skippedReportIDs} = await parsePayViaABAResponse(response);

    // The backend only sends the file once it has paid the reports in it, so we mark them as paid now to stop the Pay
    // button reappearing before the BE's pusher updates arrive.
    const skippedReportIDSet = new Set(Object.values(skippedReportIDs).flat());
    Onyx.update(
        reportIDs
            .filter((reportID) => !skippedReportIDSet.has(reportID))
            .map((reportID) => ({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                value: {statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED, stateNum: CONST.REPORT.STATE_NUM.APPROVED},
            })),
    );
    onPaid?.();
    return {abaFile: {fileName, content}, skippedReportIDs};
}

/**
 * Pays reports matching the search via ABA. The backend marks them as paid and builds the ABA file in the background.
 */
function payViaABAOnSearch(jsonQuery: SearchQueryString) {
    const exportID = rand64();
    const onyxKey = `${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${exportID}` as const;
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.SET,
                key: onyxKey,
                value: {state: CONST.EXPORT_DOWNLOAD.STATE.PREPARING, exportType: CONST.EXPORT_DOWNLOAD.TYPE.ABA},
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.SET,
                key: onyxKey,
                value: {state: CONST.EXPORT_DOWNLOAD.STATE.FAILED, exportType: CONST.EXPORT_DOWNLOAD.TYPE.ABA},
            },
        ],
    };

    markExportInitiatedLocally(exportID);
    API.write(WRITE_COMMANDS.PAY_VIA_ABA_ON_SEARCH, {jsonQuery, exportID}, onyxData);
}

function markReportPaymentReceived({
    chatReport,
    iouReport,
    currentUserAccountID,
    currentUserEmail,
    chatReportActions,
    isTrackIntentUser,
    allTransactionViolations,
    getCurrencyDecimals,
    rules,
    isChatReportArchived,
}: MarkReportPaymentReceivedFunctionParams) {
    if (!chatReport || !iouReport) {
        return;
    }
    const recipient = {accountID: iouReport.ownerAccountID ?? CONST.DEFAULT_NUMBER_ID};
    const total = getReimbursableTotal(iouReport);
    const optimisticIOUReportAction = buildOptimisticIOUReportAction({
        type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
        amount: -total,
        currency: iouReport.currency ?? '',
        comment: '',
        participants: [recipient],
        transactionID: '',
        paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
        iouReportID: iouReport.reportID,
        isSettlingUp: true,
        isSubmitterMarkedPaymentReceived: true,
        getCurrencyDecimals,
    });

    // buildOptimisticIOUReportAction formats the action's `message` as "paid ... elsewhere", so override it with
    // the "received payment" copy here. Keeping the action's message in sync fixes the optimistic chat/report
    // preview, which derives lastMessageText/lastMessageHtml from this action.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    const receivedPaymentMessage = getElsewherePaymentReportActionMessageBG(optimisticIOUReportAction.originalMessage);
    optimisticIOUReportAction.message = [{html: receivedPaymentMessage, text: receivedPaymentMessage, isEdited: false, type: CONST.REPORT.MESSAGE.TYPE.COMMENT}];

    const reportPreviewAction = getReportPreviewReportAction(chatReport.reportID, iouReport.reportID, chatReportActions);
    const optimisticReportPreviewAction = reportPreviewAction ? updateReportPreview(iouReport, reportPreviewAction, getCurrencyDecimals, true) : null;
    // A paid report has no next approver, so personalDetailsByLogins isn't needed.
    const optimisticNextStep = buildOptimisticNextStep({
        report: iouReport,
        predictedNextStatus: CONST.REPORT.STATUS_NUM.REIMBURSED,
        isTrackIntentUser,
        rules,
        personalDetailsByLogins: undefined,
    });

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
            value: {
                ...chatReport,
                iouReportID: null,
                hasOutstandingChildRequest: hasOutstandingChildRequest(
                    chatReport,
                    iouReport.reportID,
                    currentUserEmail,
                    currentUserAccountID,
                    allTransactionViolations,
                    undefined,
                    isChatReportArchived,
                    getAllReportNameValuePairs(),
                ),
                lastMessageText: getReportActionText(optimisticIOUReportAction),
                lastMessageHtml: getReportActionHtml(optimisticIOUReportAction),
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
            value: {
                [optimisticIOUReportAction.reportActionID]: {
                    ...(optimisticIOUReportAction as OnyxTypes.ReportAction),
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
            value: {
                lastMessageText: getReportActionText(optimisticIOUReportAction),
                lastMessageHtml: getReportActionHtml(optimisticIOUReportAction),
                lastVisibleActionCreated: optimisticIOUReportAction.created,
                hasOutstandingChildRequest: false,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                pendingFields: {
                    preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    partial: null,
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
                nextStep: optimisticNextStep,
                errors: null,
            },
        },
    ];

    if (optimisticReportPreviewAction) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`,
            value: {
                // Clear any mirrored failure, or it resurfaces as a phantom error once the report is deleted.
                [optimisticReportPreviewAction.reportActionID]:
                    CONST.IOU.PAY_FAILURE_PREVIEW_ERROR_KEY in (optimisticReportPreviewAction.errors ?? {})
                        ? {...optimisticReportPreviewAction, errors: {[CONST.IOU.PAY_FAILURE_PREVIEW_ERROR_KEY]: null}}
                        : optimisticReportPreviewAction,
            },
        });
    }

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
            value: {
                pendingFields: {
                    preview: null,
                    reimbursed: null,
                    partial: null,
                    nextStep: null,
                },
                errors: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
            value: {
                [optimisticIOUReportAction.reportActionID]: {
                    pendingAction: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
            value: {
                [optimisticIOUReportAction.reportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.other', 0),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
            value: {
                ...iouReport,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
            value: chatReport,
        },
    ];

    if (optimisticReportPreviewAction) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`,
            value: {
                [optimisticReportPreviewAction.reportActionID]: {
                    created: optimisticReportPreviewAction.created,
                },
            },
        });
    }

    const parameters: MarkReportPaymentReceivedParams = {
        reportID: iouReport.reportID,
        reportActionID: optimisticIOUReportAction.reportActionID,
    };

    playSound(SOUNDS.SUCCESS);
    API.write(WRITE_COMMANDS.MARK_REPORT_PAYMENT_RECEIVED, parameters, {optimisticData, successData, failureData});
    notifyNewAction(iouReport.reportID, undefined, true);
}

function payInvoice({
    paymentMethodType,
    chatReport,
    invoiceReport,
    invoiceReportTransactions,
    introSelected,
    currentUserAccountIDParam,
    currentUserEmailParam,
    currentUserLocalCurrency,
    payAsBusiness = false,
    existingB2BInvoiceReport,
    methodID,
    paymentMethod,
    activePolicy,
    conciergeChat,
    isASAPSubmitBetaEnabled,
    isSelfTourViewed,
    defaultWorkspaceName,
    chatReportActions,
    additionalOnyxData,
    shouldPlaySuccessSound = true,
    delegateAccountID,
    isTrackIntentUser,
    getCurrencyDecimals,
    rules,
    bankAccountList,
    isChatIOUReportArchived,
}: PayInvoiceArgs) {
    const recipient = {accountID: invoiceReport?.ownerAccountID ?? CONST.DEFAULT_NUMBER_ID};
    const {
        onyxData,
        params: {
            reportActionID,
            policyID,
            adminsChatReportID,
            adminsCreatedReportActionID,
            expenseChatReportID,
            expenseCreatedReportActionID,
            customUnitRateID,
            customUnitID,
            ownerEmail,
            policyName,
        },
    } = getPayMoneyRequestParams({
        initialChatReport: chatReport,
        iouReport: invoiceReport,
        iouReportTransactions: invoiceReportTransactions,
        recipient,
        paymentMethodType,
        full: true,
        payAsBusiness,
        bankAccountID: methodID,
        bankAccountList,
        existingB2BInvoiceReport,
        activePolicy,
        conciergeChat,
        currentUserAccountIDParam,
        currentUserEmailParam,
        currentUserLocalCurrency,
        introSelected,
        isASAPSubmitBetaEnabled,
        isSelfTourViewed,
        defaultWorkspaceName,
        chatReportActions,
        delegateAccountID,
        isTrackIntentUser,
        getCurrencyDecimals,
        rules,
        isChatIOUReportArchived,
        // An invoice is always paid in full, so no report is created for held expenses and personalDetailsByLogins isn't needed.
        personalDetailsByLogins: undefined,
    });

    const paymentSelected = paymentMethodType === CONST.IOU.PAYMENT_TYPE.VBBA ? CONST.IOU.PAYMENT_SELECTED.BBA : CONST.IOU.PAYMENT_SELECTED.PBA;
    completePaymentOnboarding(paymentSelected, introSelected, isSelfTourViewed, currentUserAccountIDParam, conciergeChat, delegateAccountID);

    let params: PayInvoiceParams = {
        reportID: invoiceReport?.reportID,
        reportActionID,
        paymentMethodType,
        payAsBusiness,
    };

    if (paymentMethod === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT) {
        params.bankAccountID = methodID;
    }

    if (paymentMethod === CONST.PAYMENT_METHODS.DEBIT_CARD) {
        params.fundID = methodID;
    }

    if (policyID) {
        params = {
            ...params,
            policyID,
            adminsChatReportID,
            adminsCreatedReportActionID,
            expenseChatReportID,
            expenseCreatedReportActionID,
            customUnitRateID,
            customUnitID,
            ownerEmail,
            policyName,
        };
    }

    if (shouldPlaySuccessSound) {
        playSound(SOUNDS.SUCCESS);
    }
    API.write(WRITE_COMMANDS.PAY_INVOICE, params, mergeAdditionalPayOnyxData(onyxData, additionalOnyxData));
}

/** Save the preferred payment method for a policy or personal DM */
function savePreferredPaymentMethod(
    policyID: string | undefined,
    paymentMethod: string,
    type: ValueOf<typeof CONST.LAST_PAYMENT_METHOD> | undefined,
    prevPaymentMethod?: OnyxTypes.LastPaymentMethodType | string,
) {
    if (!policyID) {
        return;
    }

    // to make it easier to revert to the previous last payment method, we will save it to this key
    Onyx.merge(`${ONYXKEYS.NVP_LAST_PAYMENT_METHOD}`, {
        [policyID]: type
            ? {
                  [type]: {name: paymentMethod},
                  [CONST.LAST_PAYMENT_METHOD.LAST_USED]: {name: typeof prevPaymentMethod === 'string' ? prevPaymentMethod : (prevPaymentMethod?.lastUsed?.name ?? paymentMethod)},
              }
            : paymentMethod,
    });
}

export {
    cancelPayment,
    completePaymentOnboarding,
    getBankAccountToSetUpBeforePaying,
    markReportPaymentReceived,
    payInvoice,
    payMoneyRequest,
    payViaABA,
    payViaABAOnSearch,
    savePreferredPaymentMethod,
};
export type {ABAFile, PayMoneyRequestFunctionParams, PayViaABAResult};
