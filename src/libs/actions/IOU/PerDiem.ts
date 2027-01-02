import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import type {WriteReadyBarrier} from '@libs/API';
import * as API from '@libs/API';
import type {CreatePerDiemRequestParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {convertAmountToDisplayString, convertToFrontendAmountAsString} from '@libs/CurrencyUtils';
import DateUtils from '@libs/DateUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {updateIOUOwnerAndTotal} from '@libs/IOUUtils';
import {validateAmount} from '@libs/MoneyRequestUtils';
import {buildOptimisticNextStep} from '@libs/NextStepUtils';
import * as NumberUtils from '@libs/NumberUtils';
import {addSMSDomainIfPhoneNumber} from '@libs/PhoneNumber';
import {getPerDiemCustomUnit, getPerDiemRateCustomUnitRate, getReimbursementChoice} from '@libs/PolicyUtils';
import {getReportActionHtml, getReportActionText} from '@libs/ReportActionsUtils';
import type {OptimisticIOUReportAction, ReportStateAndStatus} from '@libs/ReportUtils';
import {
    buildOptimisticChatReport,
    buildOptimisticCreatedReportAction,
    buildOptimisticExpenseReport,
    buildOptimisticIOUReport,
    buildOptimisticMoneyRequestEntities,
    buildOptimisticReportPreview,
    buildOptimisticSelfDMReport,
    generateReportID,
    getChatByParticipants,
    getChatReportFromMoneyRequestReport,
    getFinalizedDeferredBatchReportState,
    getNewestOutstandingReportForUser,
    getReimbursableTotal,
    getUnheldReimbursableTotal,
    isExpenseReport,
    isMoneyRequestReport as isMoneyRequestReportReportUtils,
    shouldCreateNewMoneyRequestReport as shouldCreateNewMoneyRequestReportReportUtils,
    updateReportPreview,
} from '@libs/ReportUtils';
import playSound, {SOUNDS} from '@libs/Sound';
import {buildOptimisticTransaction} from '@libs/TransactionUtils';

import {buildOptimisticPolicyRecentlyUsedTags} from '@userActions/Policy/Tag';
import {notifyNewAction} from '@userActions/Report/reportActionSubscribers';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import type {Attendee, Participant} from '@src/types/onyx/IOU';
import type {OnyxData} from '@src/types/onyx/Request';
import type {TransactionCustomUnit} from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry, OnyxInputValue} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {MoneyRequestInformation} from './MoneyRequestBuilder';
import type {NewTransactionFlagScope} from './PendingNewTransactions';
import type BasePolicyParams from './types/BasePolicyParams';
import type BaseTransactionParams from './types/BaseTransactionParams';
import type RequestMoneyParticipantParams from './types/RequestMoneyParticipantParams';

import {getAllPersonalDetails, getAllReportNameValuePairs, getAllReports} from '.';
import {
    buildMinimalTransactionForFormula,
    buildOnyxDataForMoneyRequest,
    getReportPreviewReportAction,
    mergePolicyRecentlyUsedCategories,
    mergePolicyRecentlyUsedCurrencies,
} from './MoneyRequestBuilder';
import resolveWriteBarrier from './resolveWriteBarrier';
import signalExpenseAddedGrowl from './signalExpenseAddedGrowl';

function removeSubrate(transaction: OnyxEntry<OnyxTypes.Transaction>, currentIndex: string) {
    if (!transaction) {
        return;
    }

    // Index comes from the route params and is a string
    const index = Number(currentIndex);
    if (index === -1) {
        return;
    }
    const existingSubrates = transaction.comment?.customUnit?.subRates ?? [];

    const newSubrates = [...existingSubrates];
    newSubrates.splice(index, 1);

    // Onyx.merge won't remove the null nested object values, this is a workaround
    // to remove nested keys while also preserving other object keys
    // Doing a deep clone of the transaction to avoid mutating the original object and running into a cache issue when using Onyx.set
    const newTransaction: OnyxTypes.Transaction = {
        ...transaction,
        comment: {
            ...transaction.comment,
            customUnit: {
                ...transaction.comment?.customUnit,
                subRates: newSubrates,
                quantity: null,
            },
        },
    };

    Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`, newTransaction);
}

function updateSubrate(transaction: OnyxEntry<OnyxTypes.Transaction>, currentIndex: string, quantity: number, id: string, name: string, rate: number) {
    if (!transaction) {
        return;
    }

    // Index comes from the route params and is a string
    const index = Number(currentIndex);
    if (index === -1) {
        return;
    }
    const existingSubrates = transaction.comment?.customUnit?.subRates ?? [];

    if (index >= existingSubrates.length) {
        return;
    }

    const newSubrates = [...existingSubrates];
    newSubrates.splice(index, 1, {quantity, id, name, rate});

    // Onyx.merge won't remove the null nested object values, this is a workaround
    // to remove nested keys while also preserving other object keys
    // Doing a deep clone of the transaction to avoid mutating the original object and running into a cache issue when using Onyx.set
    const newTransaction: OnyxTypes.Transaction = {
        ...transaction,
        comment: {
            ...transaction.comment,
            customUnit: {
                ...transaction.comment?.customUnit,
                subRates: newSubrates,
                quantity: null,
            },
        },
    };

    Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`, newTransaction);
}

function clearSubrates(transactionID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {comment: {customUnit: {subRates: []}}});
}

/**
 * Points a per diem draft at another workspace's per diem unit. The destination and subrates are rates of the previous
 * workspace, so they are cleared and the user picks them again from the new workspace's rates.
 */
function resetPerDiemCustomUnit(transactionID: string, customUnitID: string, customUnitPolicyID: string | undefined) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {comment: {customUnit: {customUnitID, customUnitPolicyID, customUnitRateID: null, subRates: []}}});
}

function addSubrate(transaction: OnyxEntry<OnyxTypes.Transaction>, currentIndex: string, quantity: number, id: string, name: string, rate: number) {
    if (!transaction) {
        return;
    }

    // Index comes from the route params and is a string
    const index = Number(currentIndex);
    if (index === -1) {
        return;
    }
    const existingSubrates = transaction.comment?.customUnit?.subRates ?? [];

    if (index !== existingSubrates.length) {
        return;
    }

    const newSubrates = [...existingSubrates];
    newSubrates.push({quantity, id, name, rate});

    // Onyx.merge won't remove the null nested object values, this is a workaround
    // to remove nested keys while also preserving other object keys
    // Doing a deep clone of the transaction to avoid mutating the original object and running into a cache issue when using Onyx.set
    const newTransaction: OnyxTypes.Transaction = {
        ...transaction,
        comment: {
            ...transaction.comment,
            customUnit: {
                ...transaction.comment?.customUnit,
                subRates: newSubrates,
                quantity: null,
            },
        },
    };

    Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`, newTransaction);
}

function computePerDiemExpenseAmount(customUnit: TransactionCustomUnit) {
    const subRates = customUnit.subRates ?? [];
    return subRates.reduce((total, subRate) => total + subRate.quantity * subRate.rate, 0);
}

function computePerDiemExpenseMerchant(customUnit: TransactionCustomUnit, policy: OnyxEntry<OnyxTypes.Policy>) {
    if (!customUnit.customUnitRateID) {
        return '';
    }
    const policyCustomUnit = getPerDiemCustomUnit(policy);
    const rate = policyCustomUnit?.rates?.[customUnit.customUnitRateID];
    const locationName = rate?.name ?? '';
    const startDate = customUnit.attributes?.dates.start;
    const endDate = customUnit.attributes?.dates.end;
    if (!startDate || !endDate) {
        return locationName;
    }
    const formattedTime = DateUtils.getFormattedDateRangeForPerDiem(new Date(startDate), new Date(endDate));
    return `${locationName}, ${formattedTime}`;
}

function isValidPerDiemExpenseAmount(customUnit: TransactionCustomUnit, decimals: number) {
    const perDiemAmountInCents = computePerDiemExpenseAmount(customUnit);
    const perDiemAmountString = convertToFrontendAmountAsString(perDiemAmountInCents, decimals);
    return validateAmount(perDiemAmountString, decimals, undefined, true);
}

type CompletePerDiemCustomUnit = TransactionCustomUnit & Required<Pick<TransactionCustomUnit, 'customUnitID' | 'customUnitRateID' | 'attributes'>>;

/** Shared so the UI can gate cleanup/nav on the same check the actions bail on. The type-predicate form narrows `customUnit` for the builders. */
function hasCompletePerDiemCustomUnit(customUnit: TransactionCustomUnit | undefined): customUnit is CompletePerDiemCustomUnit {
    return (
        !!customUnit &&
        !isEmptyObject(customUnit) &&
        !!customUnit.customUnitID &&
        !!customUnit.customUnitRateID &&
        (customUnit.subRates ?? []).length > 0 &&
        !isEmptyObject(customUnit.attributes)
    );
}

function computeDefaultPerDiemExpenseComment(customUnit: TransactionCustomUnit, currency: string) {
    const subRates = customUnit.subRates ?? [];
    const subRateComments = subRates.map((subRate) => {
        const rate = subRate.rate ?? 0;
        const rateComment = subRate.name ?? '';
        const quantity = subRate.quantity ?? 0;
        return `${quantity}x ${rateComment} @ ${convertAmountToDisplayString(rate, currency)}`;
    });
    return subRateComments.join(', ');
}

type PerDiemExpenseTransactionParams = Omit<BaseTransactionParams, 'amount' | 'merchant' | 'customUnitRateID' | 'taxAmount' | 'taxCode' | 'comment'> & {
    attendees?: Attendee[];
    customUnit: TransactionCustomUnit;
    comment?: string;
};

type RecentlyUsedParams = {
    destinations?: OnyxEntry<OnyxTypes.RecentlyUsedCategories>;
};

type PerDiemExpenseInformation = {
    report: OnyxEntry<OnyxTypes.Report>;
    participantParams: RequestMoneyParticipantParams;
    policyParams?: BasePolicyParams;
    recentlyUsedParams?: RecentlyUsedParams;
    transactionParams: PerDiemExpenseTransactionParams;
    newReportTotal?: number;
    newReimbursableTotal?: number;
    newNonReimbursableTotal?: number;
    newUnheldReimbursableTotal?: number;
    existingIOUReport?: OnyxEntry<OnyxTypes.Report>;
    /** The policy's tags for this expense's policyID, i.e. `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}` from the POLICY_TAGS collection. */
    policyTags: OnyxTypes.PolicyTagLists;
    isASAPSubmitBetaEnabled: boolean;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    hasViolations: boolean;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    policyRecentlyUsedCurrencies: string[];
    customUnitPolicyID?: string;
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    shouldPlaySound?: boolean;
    optimisticReportPreviewActionID?: string;
    shouldDeferAutoSubmit?: boolean;
    newTransactionFlagScope?: NewTransactionFlagScope;
    optimisticChatReportID?: string;
    optimisticTransactionID?: string;
    notifyReportID?: string;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    personalDetailsByLogins: PersonalDetailsByLogin;

    /** The reports the expense can land in. Optional until the duplicate flow passes them, which falls back to the module-level reports meanwhile. */
    existingReports?: PerDiemExpenseExistingReports;
};

/** The existing reports `getPerDiemExpenseInformation` resolves the chat report and the IOU report from. */
type PerDiemExpenseExistingReports = {
    /** The participant's workspace chat, the report at `participantParams.participant.reportID` */
    policyExpenseChat: OnyxEntry<OnyxTypes.Report>;

    /** The IOU report of the chat `getPerDiemExpenseChatReport` resolves to */
    chatIOUReport: OnyxEntry<OnyxTypes.Report>;

    /** The outstanding reports of the chat's workspace, searched when the chat has no IOU report */
    outstandingReportsForPolicy: OnyxCollection<OnyxTypes.Report>;
};

/** A per diem expense for another person that planPerDiemExpense built and commitPerDiemExpense writes. */
type PerDiemExpensePlan = {
    iouReport: OnyxTypes.Report;
    transactionID: string;
    parameters: CreatePerDiemRequestParams;
    onyxData: MoneyRequestInformation['onyxData'];

    /** The report whose list is told about the expense once the write starts. */
    newActionNotification: {reportID: string; isFromCurrentUser: boolean};
    shouldPlaySound: boolean;
    shouldSignalExpenseAdded: boolean;
};

type PerDiemExpenseInformationParams = {
    parentChatReport: OnyxEntry<OnyxTypes.Report>;
    transactionParams: PerDiemExpenseTransactionParams;
    participantParams: RequestMoneyParticipantParams;
    policyParams?: BasePolicyParams;
    recentlyUsedParams?: RecentlyUsedParams;
    existingIOUReport?: OnyxEntry<OnyxTypes.Report>;
    newReportTotal?: number;
    newReimbursableTotal?: number;
    newNonReimbursableTotal?: number;
    newUnheldReimbursableTotal?: number;
    moneyRequestReportID?: string;
    /** The policy's tags for this expense's policyID, i.e. `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}` from the POLICY_TAGS collection. */
    policyTags: OnyxTypes.PolicyTagLists;
    isASAPSubmitBetaEnabled: boolean;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    hasViolations: boolean;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    policyRecentlyUsedCurrencies: string[];
    optimisticReportPreviewActionID?: string;
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    optimisticChatReportID?: string;
    optimisticTransactionID?: string;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    personalDetailsByLogins: PersonalDetailsByLogin;
    /** Keeps a newly created optimistic expense report open when auto-submit is deferred for a batch item. */
    shouldDeferAutoSubmit?: boolean;
    newTransactionFlagScope?: NewTransactionFlagScope;

    /** The existing reports, plus the money request report the expense is created from. Optional until the duplicate flow passes them. */
    existingReports?: PerDiemExpenseExistingReports & {
        /** The report at `moneyRequestReportID` */
        moneyRequestReport: OnyxEntry<OnyxTypes.Report>;
    };
};

type PerDiemExpenseInformationForSelfDM = {
    selfDMReport: OnyxTypes.Report | undefined;
    policy: OnyxEntry<OnyxTypes.Policy>;
    transactionParams: PerDiemExpenseTransactionParams;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    /** UI-controlled id so post-submit nav lands on the report the action wrote. */
    optimisticChatReportID: string;
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    /** Readiness barrier the API write waits on, handed down by whoever triggered the navigation. */
    writeBarrier?: WriteReadyBarrier;
};

type PerDiemExpenseInformationForSelfDMResult = {
    chatReport: OnyxTypes.Report;
    transaction: OnyxTypes.Transaction;
    iouAction: OptimisticIOUReportAction;
    transactionThreadReportID: string;
    createdReportActionIDForThread: string | undefined;
    onyxData: OnyxData<
        | typeof ONYXKEYS.COLLECTION.REPORT
        | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
        | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
        | typeof ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE
        | typeof ONYXKEYS.COLLECTION.TRANSACTION
    >;
};

type GetPerDiemExpenseChatReportParams = {
    report: OnyxEntry<OnyxTypes.Report>;
    participantParams: RequestMoneyParticipantParams;

    /** The participant's workspace chat, the report at `participantParams.participant.reportID` */
    policyExpenseChat: OnyxEntry<OnyxTypes.Report>;
    currentUserAccountIDParam: number;
};

/**
 * Resolves the chat a per diem expense lands in: the chat of the report it's created from, then the participant's
 * workspace chat, then the DM with the participant. Shared with `usePerDiemSubmission`, which subscribes to this chat's
 * IOU report before calling `getPerDiemExpensePolicyID`.
 */
function getPerDiemExpenseChatReport({report, participantParams, policyExpenseChat, currentUserAccountIDParam}: GetPerDiemExpenseChatReportParams): OnyxInputValue<OnyxTypes.Report> {
    const {payeeAccountID = currentUserAccountIDParam, participant} = participantParams;
    const payerAccountID = Number(participant.accountID);

    const parentChatReport = getChatReportFromMoneyRequestReport(report);
    const parentChatReportCandidate = parentChatReport?.reportID ? parentChatReport : null;
    const policyExpenseChatCandidate = participant.isPolicyExpenseChat ? (policyExpenseChat ?? null) : null;
    return parentChatReportCandidate ?? policyExpenseChatCandidate ?? getChatByParticipants([payerAccountID, payeeAccountID]) ?? null;
}

type GetPerDiemExpensePolicyIDParams = GetPerDiemExpenseChatReportParams & {
    existingIOUReport?: OnyxEntry<OnyxTypes.Report>;
    isASAPSubmitBetaEnabled: boolean;
    rules: OnyxCollection<OnyxTypes.Rule>;

    /** The IOU report of the chat `getPerDiemExpenseChatReport` resolves to */
    chatIOUReport: OnyxEntry<OnyxTypes.Report>;
};

/**
 * Resolves the policyID that `getPerDiemExpenseInformation`'s iouReport will end up with, without waiting for its
 * STEP 1/STEP 2 (chatReport/iouReport resolution) to run. It is read-only and does not build any optimistic report or
 * transaction. Keep in sync with STEP 1/STEP 2 in `getPerDiemExpenseInformation` (and the chat report/moneyRequestReportID
 * resolution in `planPerDiemExpense`) if their resolution order changes.
 */
function getPerDiemExpensePolicyID({
    report,
    participantParams,
    policyExpenseChat,
    chatIOUReport,
    existingIOUReport,
    isASAPSubmitBetaEnabled,
    rules,
    currentUserAccountIDParam,
}: GetPerDiemExpensePolicyIDParams): string | undefined {
    const isPolicyExpenseChat = participantParams.participant.isPolicyExpenseChat;
    const isMoneyRequestReport = isMoneyRequestReportReportUtils(report);
    const chatReport = getPerDiemExpenseChatReport({report, participantParams, policyExpenseChat, currentUserAccountIDParam});

    let iouReport: OnyxInputValue<OnyxTypes.Report> = null;
    if (existingIOUReport) {
        iouReport = existingIOUReport;
    } else if (isMoneyRequestReport && report?.reportID) {
        iouReport = report;
    } else if (chatReport?.iouReportID && chatIOUReport?.reportID === chatReport.iouReportID) {
        // Only trust the IOU report passed in when it is the one this chat points at
        iouReport = chatIOUReport;
    }
    const shouldCreateNew = shouldCreateNewMoneyRequestReportReportUtils(iouReport, chatReport, false, isASAPSubmitBetaEnabled, rules);

    if (iouReport && !shouldCreateNew) {
        return iouReport.policyID;
    }
    return isPolicyExpenseChat ? (chatReport?.policyID ?? CONST.POLICY.OWNER_EMAIL_FAKE) : undefined;
}

/**
 * Gathers all the data needed to submit a per diem expense. It attempts to find existing reports, iouReports, and receipts. If it doesn't find them, then
 * it creates optimistic versions of them and uses those instead
 */
function getPerDiemExpenseInformation(perDiemExpenseInformation: PerDiemExpenseInformationParams): MoneyRequestInformation {
    const {
        parentChatReport,
        transactionParams,
        participantParams,
        policyParams = {},
        recentlyUsedParams = {},
        existingIOUReport: existingIOUReportParam,
        newReportTotal,
        newReimbursableTotal,
        newNonReimbursableTotal,
        newUnheldReimbursableTotal,
        moneyRequestReportID = '',
        policyTags,
        isASAPSubmitBetaEnabled,
        currentUserAccountIDParam,
        currentUserEmailParam,
        hasViolations,
        quickAction,
        policyRecentlyUsedCurrencies,
        optimisticReportPreviewActionID,
        personalDetails,
        optimisticChatReportID,
        optimisticTransactionID: uiProvidedOptimisticTransactionID,
        formatPhoneNumber,
        delegateAccountID,
        isTrackIntentUser,
        getCurrencyDecimals,
        rules,
        isVendorMatchingBetaEnabled,
        personalDetailsByLogins,
        shouldDeferAutoSubmit,
        newTransactionFlagScope,
        existingReports,
    } = perDiemExpenseInformation;
    const {payeeAccountID = currentUserAccountIDParam, payeeEmail = currentUserEmailParam, participant} = participantParams;
    const {policy, policyCategories, policyTagList, policyRecentlyUsedCategories, policyRecentlyUsedTags} = policyParams;
    const {destinations: recentlyUsedDestinations} = recentlyUsedParams;
    const {comment = '', currency, created, category, tag, customUnit, billable, attendees, reimbursable} = transactionParams;

    const amount = computePerDiemExpenseAmount(customUnit);
    const merchant = computePerDiemExpenseMerchant(customUnit, policy);
    const defaultComment = computeDefaultPerDiemExpenseComment(customUnit, currency);
    const finalComment = comment || defaultComment;

    const payerEmail = addSMSDomainIfPhoneNumber(participant.login ?? '');
    const payerAccountID = Number(participant.accountID);
    const isPolicyExpenseChat = participant.isPolicyExpenseChat;

    // The duplicate flow doesn't pass the existing reports yet, so it still reads them from the module-level reports
    const allReports = existingReports ? undefined : getAllReports();
    const allPersonalDetails = getAllPersonalDetails();

    // STEP 1: Get existing chat report OR build a new optimistic one
    let isNewChatReport = false;
    let chatReport = !isEmptyObject(parentChatReport) && parentChatReport?.reportID ? parentChatReport : null;

    // If this is a policyExpenseChat, the chatReport must exist and we can get it from Onyx.
    // report is null if the flow is initiated from the global create menu. However, participant always stores the reportID if it exists, which is the case for policyExpenseChats
    if (!chatReport && isPolicyExpenseChat) {
        chatReport = (existingReports ? existingReports.policyExpenseChat : allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${participant.reportID}`]) ?? null;
    }

    if (!chatReport) {
        chatReport = getChatByParticipants([payerAccountID, payeeAccountID]) ?? null;
    }

    // If we still don't have a report, it likely doesn't exist and we need to build an optimistic one
    if (!chatReport) {
        isNewChatReport = true;
        chatReport = buildOptimisticChatReport({
            participantList: [payerAccountID, payeeAccountID],
            optimisticReportID: optimisticChatReportID,
            currentUserAccountID: currentUserAccountIDParam,
        });
    }

    // STEP 2: Get the Expense/IOU report. If the existingIOUReport or moneyRequestReportID has been provided, we want to add the transaction to this specific report.
    // If no such reportID has been provided, let's use the chatReport.iouReportID property. In case that is not present, build a new optimistic Expense/IOU report.
    let iouReport: OnyxInputValue<OnyxTypes.Report> = null;
    if (existingIOUReportParam) {
        iouReport = existingIOUReportParam;
    } else if (moneyRequestReportID) {
        iouReport = (existingReports ? existingReports.moneyRequestReport : allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${moneyRequestReportID}`]) ?? null;
    } else {
        if (existingReports) {
            // Only trust the IOU report passed in when it is the one this chat points at
            const {chatIOUReport} = existingReports;
            iouReport = chatReport.iouReportID && chatIOUReport?.reportID === chatReport.iouReportID ? chatIOUReport : null;
        } else {
            iouReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReport.iouReportID}`] ?? null;
        }

        if (!iouReport && isPolicyExpenseChat) {
            // A workspace without outstanding reports has no entry, so default to an empty collection rather than the helper's module-level reports
            const reports = existingReports ? (existingReports.outstandingReportsForPolicy ?? {}) : allReports;
            iouReport = getNewestOutstandingReportForUser(chatReport.policyID, payeeAccountID, payeeEmail, rules, personalDetails, getAllReportNameValuePairs(), reports);
        }
    }

    const shouldCreateNewMoneyRequestReport = shouldCreateNewMoneyRequestReportReportUtils(iouReport, chatReport, false, isASAPSubmitBetaEnabled, rules);

    // Generate IDs upfront so we can pass them to buildOptimisticExpenseReport for formula computation
    const optimisticTransactionID = uiProvidedOptimisticTransactionID ?? NumberUtils.rand64();
    const optimisticReportID = generateReportID();

    let previousIOUReportState: ReportStateAndStatus | undefined;

    if (!iouReport || shouldCreateNewMoneyRequestReport) {
        const reportTransactions = buildMinimalTransactionForFormula(optimisticTransactionID, optimisticReportID, created, amount, currency, merchant);

        iouReport = isPolicyExpenseChat
            ? buildOptimisticExpenseReport({
                  chatReportID: chatReport.reportID,
                  policyID: chatReport.policyID,
                  payeeAccountID,
                  total: amount,
                  currency,
                  optimisticIOUReportID: optimisticReportID,
                  reportTransactions,
                  isASAPSubmitBetaEnabled,
                  getCurrencyDecimals,
                  rules,
                  personalDetailsByLogins,
                  shouldDeferAutoSubmit,
              })
            : buildOptimisticIOUReport(payeeAccountID, payerAccountID, amount, chatReport.reportID, currency, getCurrencyDecimals);
    } else if (isPolicyExpenseChat) {
        // Capture the previous reimbursable totals before the mutation so we can apply the diff
        // consistently regardless of whether the freshly tracked field was already populated.
        const previousReimbursableTotal = getReimbursableTotal(iouReport);
        const previousUnheldReimbursableTotal = getUnheldReimbursableTotal(iouReport);
        iouReport = {...iouReport};
        const isCurrencyMatching = iouReport?.currency === currency;
        // A `new*Total` override is already expressed in the report's currency, so unlike the raw per-transaction
        // arithmetic below, it does not need this expense's own currency to match the report's. A per diem rate can
        // carry its own currency, so without this a duplicated per diem in another currency never reaches the total.
        // Compared with `!== undefined` so a legitimate total of 0 is applied instead of being read as "no override".
        const hasReportTotalOverride = newReportTotal !== undefined;
        // Because of the Expense reports are stored as negative values, we subtract the total from the amount
        if (isCurrencyMatching || hasReportTotalOverride) {
            if (!Number.isNaN(iouReport.total) && iouReport.total !== undefined) {
                if (hasReportTotalOverride) {
                    iouReport.total = newReportTotal;
                } else {
                    iouReport.total -= amount;
                }

                if (newReimbursableTotal !== undefined) {
                    iouReport.reimbursableTotal = newReimbursableTotal;
                } else if (isCurrencyMatching) {
                    // Per diems are reimbursable, so mirror the change on the freshly tracked reimbursable total.
                    iouReport.reimbursableTotal = previousReimbursableTotal - amount;
                }
                if (newNonReimbursableTotal !== undefined) {
                    iouReport.nonReimbursableTotal = newNonReimbursableTotal;
                }
                if (newUnheldReimbursableTotal !== undefined) {
                    iouReport.unheldReimbursableTotal = newUnheldReimbursableTotal;
                }
            }

            if (typeof iouReport.unheldTotal === 'number') {
                if (hasReportTotalOverride) {
                    iouReport.unheldTotal = newReportTotal;
                } else {
                    iouReport.unheldTotal -= amount;
                }
                if (newUnheldReimbursableTotal === undefined && isCurrencyMatching) {
                    iouReport.unheldReimbursableTotal = previousUnheldReimbursableTotal - amount;
                }
            }
        }
        const finalizedBatchReportState = getFinalizedDeferredBatchReportState({
            iouReport,
            hasExistingIOUReport: !!existingIOUReportParam,
            shouldDeferAutoSubmit,
            policy,
            isASAPSubmitBetaEnabled,
        });
        if (finalizedBatchReportState) {
            iouReport.stateNum = finalizedBatchReportState.nextState.stateNum;
            iouReport.statusNum = finalizedBatchReportState.nextState.statusNum;
            previousIOUReportState = finalizedBatchReportState.previousState;
        }
    } else {
        iouReport = updateIOUOwnerAndTotal(iouReport, payeeAccountID, amount, currency);
    }

    // STEP 3: Build an optimistic transaction
    const optimisticTransaction = buildOptimisticTransaction({
        existingTransactionID: optimisticTransactionID,
        policy,
        transactionParams: {
            amount: isExpenseReport(iouReport) ? -amount : amount,
            currency,
            reportID: iouReport.reportID,
            comment: finalComment,
            created,
            category,
            merchant,
            tag,
            customUnit,
            billable,
            reimbursable,
            pendingFields: {subRates: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            attendees,
        },
    });
    iouReport.transactionCount = (iouReport.transactionCount ?? 0) + 1;

    // This is to differentiate between a normal expense and a per diem expense
    optimisticTransaction.iouRequestType = CONST.IOU.REQUEST_TYPE.PER_DIEM;
    optimisticTransaction.hasEReceipt = true;
    const optimisticPolicyRecentlyUsedCategories = mergePolicyRecentlyUsedCategories(category, policyRecentlyUsedCategories);
    const optimisticPolicyRecentlyUsedTags = buildOptimisticPolicyRecentlyUsedTags({
        policyTags,
        policyRecentlyUsedTags,
        transactionTags: tag,
    });
    const optimisticPolicyRecentlyUsedCurrencies = mergePolicyRecentlyUsedCurrencies(currency, policyRecentlyUsedCurrencies);
    const recentlyUsedDestinationsArray = Array.isArray(recentlyUsedDestinations) ? recentlyUsedDestinations : [];
    const optimisticPolicyRecentlyUsedDestinations = customUnit.customUnitRateID ? [...new Set([customUnit.customUnitRateID, ...recentlyUsedDestinationsArray])] : [];

    // STEP 4: Build optimistic reportActions. We need:
    // 1. CREATED action for the chatReport
    // 2. CREATED action for the iouReport
    // 3. IOU action for the iouReport
    // 4. The transaction thread, which requires the iouAction, and CREATED action for the transaction thread
    // 5. REPORT_PREVIEW action for the chatReport
    // Note: The CREATED action for the IOU report must be optimistically generated before the IOU action so there's no chance that it appears after the IOU action in the chat
    const [optimisticCreatedActionForChat, optimisticCreatedActionForIOUReport, iouAction, optimisticTransactionThread, optimisticCreatedActionForTransactionThread] =
        buildOptimisticMoneyRequestEntities({
            getCurrencyDecimals,
            iouReport,
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            amount,
            currency,
            comment,
            payeeEmail,
            participants: [participant],
            transactionID: optimisticTransaction.transactionID,
            currentUserAccountID: currentUserAccountIDParam,
            delegateAccountIDParam: delegateAccountID,
            // The backend creates the transaction thread itself and syncs it back via Onyx updates, so the client doesn't build it optimistically or pass its reportID to the API.
            shouldGenerateTransactionThreadReport: false,
        });

    let reportPreviewAction = shouldCreateNewMoneyRequestReport ? null : getReportPreviewReportAction(chatReport.reportID, iouReport.reportID);

    if (reportPreviewAction) {
        reportPreviewAction = updateReportPreview(iouReport, reportPreviewAction, getCurrencyDecimals, false, comment, optimisticTransaction);
    } else {
        reportPreviewAction = buildOptimisticReportPreview(
            chatReport,
            iouReport,
            getCurrencyDecimals,
            delegateAccountID,
            comment,
            optimisticTransaction,
            undefined,
            optimisticReportPreviewActionID,
        );
        chatReport.lastVisibleActionCreated = reportPreviewAction.created;

        // Generated ReportPreview action is a parent report action of the iou report.
        // We are setting the iou report's parentReportActionID to display subtitle correctly in IOU page when offline.
        iouReport.parentReportActionID = reportPreviewAction.reportActionID;
    }

    const shouldCreateOptimisticPersonalDetails = isNewChatReport && !allPersonalDetails[payerAccountID];
    // Add optimistic personal details for participant
    const optimisticPersonalDetailListAction = shouldCreateOptimisticPersonalDetails
        ? {
              [payerAccountID]: {
                  accountID: payerAccountID,
                  // Disabling this line since participant.displayName can be an empty string
                  displayName: formatPhoneNumber(participant.displayName || payerEmail),
                  login: participant.login,
                  isOptimisticPersonalDetail: true,
              },
          }
        : {};

    const predictedNextStatus =
        iouReport.statusNum ?? (getReimbursementChoice(policy) === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO ? CONST.REPORT.STATUS_NUM.CLOSED : CONST.REPORT.STATUS_NUM.OPEN);
    const optimisticNextStep = buildOptimisticNextStep({
        report: iouReport,
        predictedNextStatus,
        currentUserAccountIDParam,
        currentUserEmailParam,
        hasViolations,
        isASAPSubmitBetaEnabled,
        policy,
        isTrackIntentUser,
        rules,
        personalDetailsByLogins,
    });

    // STEP 5: Build Onyx Data
    const {optimisticData, successData, failureData} = buildOnyxDataForMoneyRequest({
        shouldFlagNewTransactionForReportTable: true,
        newTransactionFlagScope,
        shouldGenerateTransactionThreadReport: false,
        participant,
        isNewChatReport,
        shouldCreateNewMoneyRequestReport,
        policyParams: {
            policy,
            policyCategories,
            policyTagList,
        },
        isASAPSubmitBetaEnabled,
        optimisticParams: {
            chat: {
                report: chatReport,
                createdAction: optimisticCreatedActionForChat,
                reportPreviewAction,
            },
            iou: {
                report: iouReport,
                createdAction: optimisticCreatedActionForIOUReport,
                action: iouAction,
            },
            transactionParams: {
                transaction: optimisticTransaction,
                transactionThreadReport: optimisticTransactionThread,
                transactionThreadCreatedReportAction: optimisticCreatedActionForTransactionThread,
            },
            policyRecentlyUsed: {
                categories: optimisticPolicyRecentlyUsedCategories,
                tags: optimisticPolicyRecentlyUsedTags,
                currencies: optimisticPolicyRecentlyUsedCurrencies,
                destinations: optimisticPolicyRecentlyUsedDestinations,
            },
            personalDetailListAction: optimisticPersonalDetailListAction,
            nextStep: optimisticNextStep,
        },
        currentUserAccountIDParam,
        currentUserEmailParam,
        hasViolations,
        quickAction,
        personalDetails,
        delegateAccountID,
        isTrackIntentUser,
        getCurrencyDecimals,
        rules,
        personalDetailsByLogins,
        isVendorMatchingBetaEnabled,
        previousIOUReportState,
    });

    return {
        payerAccountID,
        payerEmail,
        iouReport,
        chatReport,
        transaction: optimisticTransaction,
        iouAction,
        createdChatReportActionID: isNewChatReport ? optimisticCreatedActionForChat.reportActionID : undefined,
        createdIOUReportActionID: shouldCreateNewMoneyRequestReport ? optimisticCreatedActionForIOUReport.reportActionID : undefined,
        reportPreviewAction,
        transactionThreadReportID: optimisticTransactionThread?.reportID,
        createdReportActionIDForThread: optimisticCreatedActionForTransactionThread?.reportActionID,
        onyxData: {
            optimisticData,
            successData,
            failureData,
        },
        billable,
        reimbursable,
    };
}

/**
 * Gathers all the data needed to submit a per diem expense from self DM.
 */
function getPerDiemExpenseInformationForSelfDM(perDiemExpenseInformation: PerDiemExpenseInformationForSelfDM): PerDiemExpenseInformationForSelfDMResult {
    const {selfDMReport, transactionParams, policy, currentUserAccountIDParam, currentUserEmailParam, quickAction, optimisticChatReportID, delegateAccountID, getCurrencyDecimals} =
        perDiemExpenseInformation;
    const {comment = '', currency, created, category, tag, customUnit, billable, attendees, reimbursable} = transactionParams;

    const amount = computePerDiemExpenseAmount(customUnit);
    const merchant = computePerDiemExpenseMerchant(customUnit, policy);
    const defaultComment = computeDefaultPerDiemExpenseComment(customUnit, currency);
    const finalComment = comment || defaultComment;

    const onyxData: OnyxData<
        | typeof ONYXKEYS.COLLECTION.REPORT
        | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
        | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
        | typeof ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE
        | typeof ONYXKEYS.COLLECTION.TRANSACTION
    > = {
        optimisticData: [],
        successData: [],
        failureData: [],
    };

    let chatReport = selfDMReport;

    let optimisticSelfDMReportID: string | undefined;
    let optimisticSelfDMCreatedReportActionID: string | undefined;

    // If we don't have a self DM report, create an optimistic one
    if (!chatReport) {
        const currentTime = DateUtils.getDBTime();
        const optimisticSelfDMReport = buildOptimisticSelfDMReport(currentTime, optimisticChatReportID);
        const selfDMCreatedReportAction = buildOptimisticCreatedReportAction({emailCreatingAction: currentUserEmailParam, created: currentTime});
        optimisticSelfDMReportID = optimisticSelfDMReport.reportID;
        optimisticSelfDMCreatedReportActionID = selfDMCreatedReportAction.reportActionID;
        chatReport = optimisticSelfDMReport;

        onyxData.optimisticData?.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticSelfDMReportID}`,
                value: {
                    ...optimisticSelfDMReport,
                    pendingFields: {
                        createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticSelfDMReportID}`,
                value: {isOptimisticReport: true},
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticSelfDMReportID}`,
                value: {
                    [optimisticSelfDMCreatedReportActionID]: selfDMCreatedReportAction,
                },
            },
        );
        onyxData.successData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticSelfDMReportID}`,
                value: {
                    pendingFields: {
                        createChat: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticSelfDMReportID}`,
                value: {isOptimisticReport: false},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticSelfDMReportID}`,
                value: {
                    [optimisticSelfDMCreatedReportActionID]: {
                        pendingAction: null,
                    },
                },
            },
        );
        onyxData.failureData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticSelfDMReportID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticSelfDMReportID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticSelfDMReportID}`,
                value: null,
            },
        );
    }

    onyxData.optimisticData?.push({
        onyxMethod: Onyx.METHOD.SET,
        key: ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
        value: {
            action: CONST.QUICK_ACTIONS.TRACK_PER_DIEM,
            chatReportID: chatReport?.reportID,
            isFirstQuickAction: isEmptyObject(quickAction),
            perDiemPolicyID: policy?.id,
        },
    });
    onyxData.failureData?.push({
        onyxMethod: Onyx.METHOD.SET,
        key: ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
        value: quickAction ?? null,
    });

    const optimisticTransactionID = NumberUtils.rand64();
    const optimisticTransaction = buildOptimisticTransaction({
        existingTransactionID: optimisticTransactionID,
        policy,
        transactionParams: {
            amount: -amount,
            currency,
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            comment: finalComment,
            created,
            category,
            merchant,
            tag,
            customUnit,
            billable,
            reimbursable,
            pendingFields: {subRates: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            attendees,
        },
    });

    optimisticTransaction.iouRequestType = CONST.IOU.REQUEST_TYPE.PER_DIEM;
    optimisticTransaction.hasEReceipt = true;

    const participant: Participant = {
        accountID: currentUserAccountIDParam,
        login: currentUserEmailParam,
    };

    const [, , iouAction, optimisticTransactionThread, optimisticCreatedActionForTransactionThread] = buildOptimisticMoneyRequestEntities({
        getCurrencyDecimals,
        iouReport: chatReport,
        type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
        amount,
        currency,
        comment: finalComment,
        payeeEmail: currentUserEmailParam,
        participants: [participant],
        transactionID: optimisticTransaction.transactionID,
        isPersonalTrackingExpense: true,
        currentUserAccountID: currentUserAccountIDParam,
        delegateAccountIDParam: delegateAccountID,
    });

    onyxData.optimisticData?.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
            value: {
                lastMessageText: getReportActionText(iouAction),
                lastMessageHtml: getReportActionHtml(iouAction),
                lastReadTime: DateUtils.getDBTime(),
                lastVisibleActionCreated: iouAction.created,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`,
            value: {
                [iouAction.reportActionID]: iouAction as OnyxTypes.ReportAction,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${optimisticTransaction.transactionID}`,
            value: optimisticTransaction,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticTransactionThread.reportID}`,
            value: {
                ...optimisticTransactionThread,
                pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticTransactionThread.reportID}`,
            value: {
                isOptimisticReport: true,
            },
        },
    );

    if (!isEmptyObject(optimisticCreatedActionForTransactionThread)) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticTransactionThread.reportID}`,
            value: {
                [optimisticCreatedActionForTransactionThread.reportActionID]: optimisticCreatedActionForTransactionThread,
            },
        });
    }

    onyxData.successData?.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`,
            value: {
                [iouAction.reportActionID]: {
                    pendingAction: null,
                    errors: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${optimisticTransaction.transactionID}`,
            value: {
                pendingAction: null,
                pendingFields: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticTransactionThread.reportID}`,
            value: {
                pendingFields: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticTransactionThread.reportID}`,
            value: {
                isOptimisticReport: false,
            },
        },
    );

    if (!isEmptyObject(optimisticCreatedActionForTransactionThread)) {
        onyxData.successData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticTransactionThread.reportID}`,
            value: {
                [optimisticCreatedActionForTransactionThread.reportActionID]: {
                    pendingAction: null,
                    errors: null,
                },
            },
        });
    }

    onyxData.failureData?.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`,
            value: {
                [iouAction.reportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericCreateFailureMessage'),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${optimisticTransaction.transactionID}`,
            value: {
                errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericCreateFailureMessage'),
                pendingAction: null,
                pendingFields: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticTransactionThread.reportID}`,
            value: {
                pendingFields: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticTransactionThread.reportID}`,
            value: {
                isOptimisticReport: false,
            },
        },
    );

    return {
        chatReport,
        transaction: optimisticTransaction,
        iouAction,
        transactionThreadReportID: optimisticTransactionThread.reportID,
        createdReportActionIDForThread: optimisticCreatedActionForTransactionThread?.reportActionID,
        onyxData,
    };
}

/**
 * Builds a per diem expense for another person without writing anything, or returns undefined when the workspace is missing or the per diem is incomplete.
 * The plan captures report state as it is now, so pass it to commitPerDiemExpense straight away.
 */
function planPerDiemExpense(perDiemExpenseInformation: PerDiemExpenseInformation): PerDiemExpensePlan | undefined {
    const {
        report,
        participantParams,
        policyParams = {},
        recentlyUsedParams = {},
        transactionParams,
        existingIOUReport,
        newReportTotal,
        newReimbursableTotal,
        newNonReimbursableTotal,
        newUnheldReimbursableTotal,
        policyTags,
        isASAPSubmitBetaEnabled,
        currentUserAccountIDParam,
        currentUserEmailParam,
        hasViolations,
        quickAction,
        policyRecentlyUsedCurrencies,
        customUnitPolicyID,
        personalDetails,
        shouldPlaySound: shouldPlaySoundParam = true,
        optimisticReportPreviewActionID,
        shouldDeferAutoSubmit,
        newTransactionFlagScope,
        optimisticChatReportID,
        optimisticTransactionID,
        notifyReportID,
        formatPhoneNumber,
        delegateAccountID,
        isTrackIntentUser,
        getCurrencyDecimals,
        rules,
        isVendorMatchingBetaEnabled,
        personalDetailsByLogins,
        existingReports,
    } = perDiemExpenseInformation;
    const {currency, comment = '', category, tag, created, customUnit, attendees, isFromGlobalCreate} = transactionParams;

    if (isEmptyObject(policyParams.policy) || !hasCompletePerDiemCustomUnit(customUnit)) {
        return;
    }

    // If the report is iou or expense report, we should get the linked chat report to be passed to the getMoneyRequestInformation function
    const isMoneyRequestReport = isMoneyRequestReportReportUtils(report);
    const currentChatReport = getChatReportFromMoneyRequestReport(report);
    const moneyRequestReportID = isMoneyRequestReport ? report?.reportID : '';

    const {
        iouReport,
        chatReport,
        transaction,
        iouAction,
        createdChatReportActionID,
        createdIOUReportActionID,
        reportPreviewAction,
        transactionThreadReportID,
        createdReportActionIDForThread,
        onyxData,
        billable,
        reimbursable,
    } = getPerDiemExpenseInformation({
        isVendorMatchingBetaEnabled,
        parentChatReport: currentChatReport,
        participantParams,
        policyParams,
        recentlyUsedParams,
        transactionParams,
        existingIOUReport,
        newReportTotal,
        newReimbursableTotal,
        newNonReimbursableTotal,
        newUnheldReimbursableTotal,
        moneyRequestReportID,
        policyTags,
        isASAPSubmitBetaEnabled,
        currentUserAccountIDParam,
        currentUserEmailParam,
        hasViolations,
        quickAction,
        policyRecentlyUsedCurrencies,
        optimisticReportPreviewActionID,
        personalDetails,
        optimisticChatReportID,
        optimisticTransactionID,
        formatPhoneNumber,
        delegateAccountID,
        isTrackIntentUser,
        getCurrencyDecimals,
        rules,
        personalDetailsByLogins,
        shouldDeferAutoSubmit,
        newTransactionFlagScope,
        existingReports: existingReports && {...existingReports, moneyRequestReport: isMoneyRequestReport ? report : undefined},
    });

    const customUnitRate = getPerDiemRateCustomUnitRate(policyParams.policy, customUnit.customUnitRateID);

    const customUnitRateParam = {
        id: customUnitRate?.customUnitRateID,
        name: customUnitRate?.name,
    };

    const parameters: CreatePerDiemRequestParams = {
        policyID: policyParams.policy.id,
        customUnitID: customUnit.customUnitID,
        customUnitRateID: customUnit.customUnitRateID,
        customUnitRate: JSON.stringify(customUnitRateParam),
        subRates: JSON.stringify(customUnit.subRates),
        startDateTime: customUnit.attributes.dates.start,
        endDateTime: customUnit.attributes.dates.end,
        currency,
        description: comment,
        created,
        iouReportID: iouReport.reportID,
        chatReportID: chatReport.reportID,
        transactionID: transaction.transactionID,
        reportActionID: iouAction.reportActionID,
        createdChatReportActionID,
        createdIOUReportActionID,
        reportPreviewReportActionID: reportPreviewAction.reportActionID,
        category,
        tag,
        transactionThreadReportID,
        createdReportActionIDForThread,
        billable,
        reimbursable,
        attendees: attendees ? JSON.stringify(attendees) : undefined,
        customUnitPolicyID,
        shouldDeferAutoSubmit,
    };

    return {
        iouReport,
        transactionID: transaction.transactionID,
        parameters,
        onyxData,
        newActionNotification: {reportID: notifyReportID ?? chatReport.reportID, isFromCurrentUser: participantParams.payeeAccountID === currentUserAccountIDParam},
        shouldPlaySound: shouldPlaySoundParam,
        shouldSignalExpenseAdded: !!isFromGlobalCreate,
    };
}

/**
 * Runs what planPerDiemExpense leaves out, in this order: the sound, the request, then the Expense added message.
 *
 * @param writeBarrier - Readiness barrier the API write waits on, handed down by whoever triggered the navigation.
 * Without one, the request is sent right away unless Search has a write pending, in which case it waits for Search.
 */
function commitPerDiemExpense(plan: PerDiemExpensePlan, writeBarrier?: WriteReadyBarrier) {
    if (plan.shouldPlaySound) {
        playSound(SOUNDS.DONE);
    }

    const {newActionNotification} = plan;
    API.writeWhenReady(
        WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST,
        plan.parameters,
        plan.onyxData,
        resolveWriteBarrier({writeBarrier, optimisticWatchKey: `${ONYXKEYS.COLLECTION.TRANSACTION}${plan.transactionID}`}),
        {onWriteStarted: () => notifyNewAction(newActionNotification.reportID, undefined, newActionNotification.isFromCurrentUser)},
    );

    if (plan.shouldSignalExpenseAdded) {
        signalExpenseAddedGrowl(plan.transactionID, CONST.SEARCH.DATA_TYPES.EXPENSE);
    }
}

/**
 * Submit a per diem expense from self DM
 */
function submitPerDiemExpenseForSelfDM(submitPerDiemExpenseInformation: PerDiemExpenseInformationForSelfDM) {
    const {
        selfDMReport,
        policy,
        transactionParams,
        currentUserAccountIDParam,
        currentUserEmailParam,
        quickAction,
        optimisticChatReportID,
        delegateAccountID,
        isTrackIntentUser,
        getCurrencyDecimals,
        writeBarrier,
    } = submitPerDiemExpenseInformation;
    const {currency, comment = '', category, tag, created, customUnit, attendees, billable, reimbursable, isFromGlobalCreate} = transactionParams;

    if (isEmptyObject(policy) || !hasCompletePerDiemCustomUnit(customUnit)) {
        return;
    }

    const {chatReport, transaction, iouAction, transactionThreadReportID, createdReportActionIDForThread, onyxData} = getPerDiemExpenseInformationForSelfDM({
        getCurrencyDecimals,
        selfDMReport,
        policy,
        transactionParams,
        currentUserAccountIDParam,
        currentUserEmailParam,
        quickAction,
        optimisticChatReportID,
        delegateAccountID,
        isTrackIntentUser,
    });

    const customUnitRate = getPerDiemRateCustomUnitRate(policy, customUnit.customUnitRateID);

    const customUnitRateParam = {
        id: customUnitRate?.customUnitRateID,
        name: customUnitRate?.name,
    };

    const parameters: CreatePerDiemRequestParams = {
        policyID: policy?.id,
        customUnitID: customUnit.customUnitID,
        customUnitRateID: customUnit.customUnitRateID,
        customUnitRate: JSON.stringify(customUnitRateParam),
        subRates: JSON.stringify(customUnit.subRates),
        startDateTime: customUnit.attributes.dates.start,
        endDateTime: customUnit.attributes.dates.end,
        currency,
        description: comment,
        created,
        chatReportID: chatReport.reportID,
        transactionID: transaction.transactionID,
        reportActionID: iouAction.reportActionID,
        reportPreviewReportActionID: '',
        category,
        tag,
        transactionThreadReportID,
        createdReportActionIDForThread,
        billable,
        reimbursable,
        attendees: attendees ? JSON.stringify(attendees) : undefined,
    };

    playSound(SOUNDS.DONE);

    API.writeWhenReady(
        WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST,
        parameters,
        onyxData,
        resolveWriteBarrier({writeBarrier, optimisticWatchKey: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`}),
        {onWriteStarted: () => notifyNewAction(chatReport.reportID, undefined, true)},
    );

    if (isFromGlobalCreate) {
        signalExpenseAddedGrowl(transaction.transactionID, CONST.SEARCH.DATA_TYPES.EXPENSE);
    }
}

export {
    removeSubrate,
    updateSubrate,
    clearSubrates,
    resetPerDiemCustomUnit,
    addSubrate,
    computePerDiemExpenseAmount,
    isValidPerDiemExpenseAmount,
    hasCompletePerDiemCustomUnit,
    getPerDiemExpenseChatReport,
    getPerDiemExpensePolicyID,
    getPerDiemExpenseInformation,
    planPerDiemExpense,
    commitPerDiemExpense,
    submitPerDiemExpenseForSelfDM,
};

export type {PerDiemExpenseTransactionParams, PerDiemExpenseInformation};
