import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';
import type {StartWithLoading} from '@hooks/usePressLoading';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import type {ReportAttributesDerivedValue} from '@src/types/onyx/DerivedValues';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {hasSeenTourSelector} from '@selectors/Onboarding';

import type {WriteOverrides} from './Navigation/helpers/submitWithDismissFirst';

import {
    getMoneyRequestParticipantsFromReport,
    setMoneyRequestAmount,
    setMoneyRequestParticipantsFromReport,
    setMoneyRequestTaxAmount,
    setMoneyRequestTaxRate,
} from './actions/IOU/MoneyRequest';
import {sendMoneyElsewhere, sendMoneyWithWallet} from './actions/IOU/SendMoney';
import {resetSplitShares, setDraftSplitTransaction, setSplitShares} from './actions/IOU/Split';
import {requestMoney, trackExpense} from './actions/IOU/TrackExpense';
import {updateMoneyRequestAmountAndCurrency} from './actions/IOU/UpdateMoneyRequest';
import {setTransactionReport} from './actions/Transaction';
import {convertToBackendAmount} from './CurrencyUtils';
import {
    calculateDefaultReimbursable,
    getExistingTransactionID,
    isLookingAroundSearchRoutingActive,
    isMovingTransactionFromTrackExpense,
    isParticipantP2P,
    isSelfDMSoleDestination,
    navigateToConfirmationPage,
    navigateToParticipantPage,
    resolveOptimisticChatReportID,
} from './IOUUtils';
import cleanupAfterSkipConfirmSubmit from './Navigation/helpers/cleanupAfterSkipConfirmSubmit';
import {submitWithDismissFirst} from './Navigation/helpers/submitWithDismissFirst';
import Navigation from './Navigation/Navigation';
import {rand64} from './NumberUtils';
import {getParticipantsOption, getReportOption} from './OptionsListUtils';
import {getLoginByAccountID} from './PersonalDetailsUtils';
import {isTaxTrackingEnabled} from './PolicyUtils';
import {getPolicyExpenseChat, getTransactionDetails, isMoneyRequestReport, isPolicyExpenseChat, isSelfDM, shouldEnableNegative} from './ReportUtils';
import runWithLoading from './runWithLoading';
import shouldUseDefaultExpensePolicy from './shouldUseDefaultExpensePolicy';
import {
    calculateTaxAmount,
    getAmount,
    getCurrency,
    getDefaultTaxCode,
    getIsFromGlobalCreate,
    getTaxValue,
    hasReceipt,
    isExpenseUnreported,
    isFailedScanAmountPlaceholder,
} from './TransactionUtils';

type SubmitAmountArgs = {
    /** Shows the spinner of the pressed button before a slow save runs */
    startWithLoading?: StartWithLoading;

    dateFnsLocale: DateFnsLocale | undefined;
    report: OnyxEntry<OnyxTypes.Report>;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    splitDraftTransaction: OnyxEntry<OnyxTypes.Transaction>;
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    reportPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    isDraftChatReport: boolean | undefined;
    selectedCurrency: string;
    decimals: number;
    iouType: IOUType;
    transactionID: string;
    reportID: string;
    action: IOUAction;
    backTo: Route | undefined;
    backToReport: string | undefined;
    shouldKeepUserInput: boolean;
    shouldSkipConfirmation: boolean;
    isReportArchived: boolean;
    currentUserPersonalDetails: OnyxTypes.PersonalDetails;
    delegateAccountID: number | undefined;
    selfDMReport: OnyxEntry<OnyxTypes.Report>;
    defaultExpensePolicy: OnyxEntry<OnyxTypes.Policy>;
    personalPolicy: OnyxEntry<Pick<OnyxTypes.Policy, 'id' | 'type' | 'autoReporting' | 'outputCurrency'>>;
    navigateBack: () => void;
    amount: string;
    paymentMethod?: PaymentMethodType;
    translate: LocalizedTranslate;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    /** Whether the app is offline. Offline suppresses the LOOKING_AROUND self-DM -> Search routing. */
    isOffline?: boolean;

    // Submit-time Onyx data — supplied by the screen via AmountSubmitDataSync so this module owns no subscriptions.
    rules: OnyxCollection<OnyxTypes.Rule>;
    allPersonalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    allReports: OnyxCollection<OnyxTypes.Report>;
    allReportDrafts: OnyxCollection<OnyxTypes.Report>;
    allReportNVPs: OnyxCollection<OnyxTypes.ReportNameValuePairs>;
    transactionDrafts: OnyxCollection<OnyxTypes.Transaction>;
    transactionViolations: OnyxCollection<OnyxTypes.TransactionViolations>;
    storedTransaction: OnyxEntry<OnyxTypes.Transaction>;
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    userBillingGracePeriodEnds: OnyxCollection<OnyxTypes.BillingGraceEndPeriod>;
    duplicateTransactions: OnyxCollection<OnyxTypes.Transaction>;
    duplicateTransactionViolations: OnyxCollection<OnyxTypes.TransactionViolations>;
    isTrackIntentUser: boolean | undefined;
    reportAttributes: ReportAttributesDerivedValue['reports'] | undefined;
    isASAPSubmitBetaEnabled: boolean;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    onboarding: OnyxEntry<OnyxTypes.Onboarding>;
    introSelected: OnyxEntry<OnyxTypes.IntroSelected>;
    recentWaypoints: OnyxEntry<OnyxTypes.RecentWaypoint[]>;
    policyRecentlyUsedCurrencies: OnyxEntry<string[]>;
    amountOwed: OnyxEntry<number>;
    ownerBillingGracePeriodEnd: OnyxEntry<number>;
    conciergeReportID: OnyxEntry<string>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    conciergeChat: OnyxEntry<OnyxTypes.Report>;
    isVendorMatchingBetaEnabled: boolean | undefined;
};

/**
 * Look up a report by ID across the supplied `COLLECTION.REPORT` and `COLLECTION.REPORT_DRAFT`
 * collections. Returns the report-draft entry when no concrete report exists for the ID.
 */
function getReportOrReportDraftForAmount(
    reportID: string | undefined,
    allReports: OnyxCollection<OnyxTypes.Report>,
    allReportDrafts: OnyxCollection<OnyxTypes.Report>,
): OnyxEntry<OnyxTypes.Report> {
    if (!reportID) {
        return undefined;
    }
    return allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] ?? allReportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportID}`];
}

type GetIsP2PForAmountArgs = {
    chatReportForP2P: OnyxEntry<OnyxTypes.Report>;
    currentUserAccountID: number | undefined;
};

/**
 * Determines whether the first participant of `chatReportForP2P` is a P2P participant.
 * The caller is responsible for resolving the correct chat report (e.g. via reactive
 * `useReportOrReportDraft` hooks for editing flows where the transaction thread must be
 * traversed to the actual chat report).
 */
function getIsP2PForAmount({chatReportForP2P, currentUserAccountID}: GetIsP2PForAmountArgs): boolean {
    const firstParticipant = getMoneyRequestParticipantsFromReport(chatReportForP2P, currentUserAccountID).at(0);
    return isParticipantP2P(firstParticipant);
}

/**
 * Determines whether a transaction's current tax code is still the auto-applied default for the given currency
 * (i.e. the user has not manually picked a different rate).
 */
function isTaxCodeAutoDefaultForCurrency(
    policy: OnyxEntry<OnyxTypes.Policy>,
    transaction: OnyxEntry<OnyxTypes.Transaction>,
    currency: string | undefined,
    taxCode: string | undefined,
): boolean {
    if (taxCode === '') {
        return false;
    }
    const defaultTaxCodeForCurrency = getDefaultTaxCode(policy, transaction, currency);
    return !taxCode || taxCode === defaultTaxCodeForCurrency;
}

type SubmitAmountContext = {
    isEditing: boolean;
    isCreateAction: boolean;
    isSubmitAction: boolean;
    isSubmitType: boolean;
    isSplitBill: boolean;
    isEditingSplitBill: boolean;
    currentTransaction: OnyxEntry<OnyxTypes.Transaction>;
    allowNegative: boolean;
    disableOppositeConversion: boolean;
    currentUserAccountID: number;
    currentUserEmail: string;
    existingTransactionID: string | undefined;
    isASAPSubmitBetaEnabled: boolean;
    newAmount: number;
    isVendorMatchingBetaEnabled: boolean | undefined;
};

function navigateToConfirmationAfterAssigningParticipants(
    transactionID: string,
    report: OnyxEntry<OnyxTypes.Report>,
    currentUserAccountID: number,
    iouType: IOUType,
    reportID: string,
    backToReport: string | undefined,
): void {
    setMoneyRequestParticipantsFromReport(transactionID, report, currentUserAccountID).then(() => {
        navigateToConfirmationPage(iouType, transactionID, reportID, backToReport);
    });
}

function navigateToDefaultWorkspace(
    transactionID: string,
    transactionReportID: string | undefined,
    targetReport: OnyxEntry<OnyxTypes.Report>,
    currentUserAccountID: number,
    iouTypeTrackOrSubmit: IOUType,
): void {
    setTransactionReport(transactionID, {reportID: transactionReportID}, true);
    setMoneyRequestParticipantsFromReport(transactionID, targetReport, currentUserAccountID).then(() => {
        Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, iouTypeTrackOrSubmit, transactionID, targetReport?.reportID));
    });
}

function navigateToExistingParticipantConfirmation(navigationIOUType: IOUType, transactionID: string, chatReportID: string | undefined): void {
    Navigation.setNavigationActionToMicrotaskQueue(() => {
        Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, navigationIOUType, transactionID, chatReportID));
    });
}

function navigateToParticipantPageDeferred(iouType: IOUType, transactionID: string, reportID: string): void {
    Navigation.setNavigationActionToMicrotaskQueue(() => {
        navigateToParticipantPage(iouType, transactionID, reportID);
    });
}

function buildSubmitAmountContext(args: SubmitAmountArgs): SubmitAmountContext {
    const {action, iouType, transaction, splitDraftTransaction, report, policy, currentUserPersonalDetails, isASAPSubmitBetaEnabled, amount} = args;
    const isEditing = action === CONST.IOU.ACTION.EDIT;
    const isCreateAction = action === CONST.IOU.ACTION.CREATE;
    const isSubmitAction = action === CONST.IOU.ACTION.SUBMIT;
    const isSubmitType = iouType === CONST.IOU.TYPE.SUBMIT;
    const isSplitBill = iouType === CONST.IOU.TYPE.SPLIT;
    const isEditingSplitBill = isEditing && isSplitBill;
    return {
        isVendorMatchingBetaEnabled: args.isVendorMatchingBetaEnabled,
        isEditing,
        isCreateAction,
        isSubmitAction,
        isSubmitType,
        isSplitBill,
        isEditingSplitBill,
        currentTransaction: isEditingSplitBill && !isEmptyObject(splitDraftTransaction) ? splitDraftTransaction : transaction,
        allowNegative: shouldEnableNegative(report, policy, iouType, transaction?.participants),
        disableOppositeConversion: isCreateAction || (isSubmitType && isSubmitAction),
        currentUserAccountID: currentUserPersonalDetails.accountID,
        currentUserEmail: currentUserPersonalDetails.login ?? '',
        existingTransactionID: getExistingTransactionID(transaction?.linkedTrackedExpenseReportAction),
        isASAPSubmitBetaEnabled,
        newAmount: convertToBackendAmount(Number.parseFloat(amount)),
    };
}

function buildReportParticipants(args: SubmitAmountArgs) {
    const {
        report,
        policy,
        currentUserPersonalDetails,
        reportAttributes,
        allReportDrafts,
        allReportNVPs,
        allPersonalDetails,
        conciergeReportID,
        translate,
        dateFnsLocale,
        convertToDisplayString,
        formatPhoneNumber,
        rules,
    } = args;
    const selectedParticipants = getMoneyRequestParticipantsFromReport(report, currentUserPersonalDetails.accountID);
    const reportIDToCheck = isMoneyRequestReport(report) ? report?.chatReportID : report?.reportID;
    const reportDraft = allReportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportIDToCheck}`];
    return selectedParticipants.map((participant) => {
        const participantAccountID = participant?.accountID ?? CONST.DEFAULT_NUMBER_ID;
        const privateIsArchived = !!allReportNVPs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${participant.reportID}`]?.private_isArchived;
        return participantAccountID
            ? getParticipantsOption(participant, allPersonalDetails, translate, formatPhoneNumber)
            : getReportOption({
                  participant,
                  privateIsArchived,
                  policy,
                  personalDetails: allPersonalDetails,
                  conciergeReportID,
                  reportAttributesDerived: reportAttributes,
                  reportDraft,
                  currentUserAccountID: currentUserPersonalDetails.accountID,
                  localize: {
                      translate,
                      dateFnsLocale,
                      convertToDisplayString,
                      formatPhoneNumber,
                  },
                  rules,
                  // Passing pendingDeleteMemberAccountIDs as undefined is intentional, getMoneyRequestParticipantsFromReport only report-backs policy expense chats, self DMs and invoice rooms.
                  pendingDeleteMemberAccountIDs: undefined,
              });
    });
}

type ParticipantOption = ReturnType<typeof buildReportParticipants>[number];

function submitSkipConfirmationPayment(args: SubmitAmountArgs, ctx: SubmitAmountContext, participants: ParticipantOption[]): void {
    const {report, selectedCurrency, paymentMethod, quickAction, delegateAccountID, getCurrencyDecimals} = args;
    const {currentUserAccountID, newAmount: backendAmount} = ctx;
    const {optimisticChatReportID, chatReportID} = resolveOptimisticChatReportID([participants.at(0)?.accountID ?? CONST.DEFAULT_NUMBER_ID, currentUserAccountID], report);
    const sendMoneyParams = {
        report,
        quickAction,
        amount: backendAmount,
        currency: selectedCurrency,
        comment: '',
        currentUserAccountID,
        recipient: participants.at(0) ?? {},
        optimisticChatReportID,
        shouldStartTracking: false,
        delegateAccountID,
        getCurrencyDecimals,
    };

    const executeSendMoneyWrite = () => {
        if (paymentMethod === CONST.IOU.PAYMENT_TYPE.EXPENSIFY) {
            sendMoneyWithWallet(sendMoneyParams);
        } else {
            sendMoneyElsewhere(sendMoneyParams);
        }
    };

    submitWithDismissFirst({
        executeWrite: executeSendMoneyWrite,
        destinationReportID: chatReportID,
        telemetryContext: {
            scenario: CONST.TELEMETRY.SUBMIT_EXPENSE_SCENARIO.SEND_MONEY,
            iouType: CONST.IOU.TYPE.PAY,
            requestType: CONST.IOU.TYPE.PAY,
            isFromGlobalCreate: isEmptyObject(report) || !report?.reportID,
            hasReceipt: false,
        },
    });
}

function submitSkipConfirmationExpense(args: SubmitAmountArgs, ctx: SubmitAmountContext, participants: ParticipantOption[], defaultReimbursable: boolean): void {
    const {
        report,
        iouType,
        transaction,
        policyTags,
        isDraftChatReport,
        delegateAccountID,
        selectedCurrency,
        backToReport,
        selfDMReport,
        quickAction,
        onboarding,
        introSelected,
        isOffline,
        recentWaypoints,
        transactionViolations,
        transactionDrafts,
        storedTransaction,
        policyRecentlyUsedCurrencies,
        allPersonalDetails,
        conciergeChat,
        action,
        currentUserPersonalDetails,
        isTrackIntentUser,
        formatPhoneNumber,
        getCurrencyDecimals,
        rules,
    } = args;
    const {currentUserAccountID, currentUserEmail, existingTransactionID, isASAPSubmitBetaEnabled, newAmount: backendAmount} = ctx;

    if (iouType !== CONST.IOU.TYPE.SUBMIT && iouType !== CONST.IOU.TYPE.REQUEST && iouType !== CONST.IOU.TYPE.TRACK) {
        return;
    }
    const participant = participants.at(0);
    const optimisticTransactionID = rand64();
    const {optimisticChatReportID} = resolveOptimisticChatReportID([participant?.accountID ?? CONST.DEFAULT_NUMBER_ID, currentUserAccountID], report);
    const isTrackExpenseSubmit = iouType === CONST.IOU.TYPE.TRACK;
    // Whether this expense's sole destination is the current user's self-DM. Scopes the LOOKING_AROUND
    // "route to Spend > Expenses" behaviour to the self-DM case (matches the confirmation step).
    const isSelfDMDestination = isSelfDMSoleDestination(participants, iouType, currentUserAccountID);
    const draftTransactionIDsList = Object.keys(transactionDrafts ?? {});
    const isSelfTourViewed = hasSeenTourSelector(onboarding);
    const executeExpenseWrite = (overrides: WriteOverrides) => {
        if (isTrackExpenseSubmit) {
            trackExpense({
                report,
                isDraftPolicy: false,
                isDraftChatReport: !!isDraftChatReport,
                participantParams: {
                    payeeEmail: currentUserEmail,
                    payeeAccountID: currentUserAccountID,
                    participant: participant ?? {},
                },
                transactionParams: {
                    amount: backendAmount,
                    currency: selectedCurrency ?? CONST.CURRENCY.USD,
                    created: transaction?.created,
                    merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                    reimbursable: defaultReimbursable,
                    isFromGlobalCreate: getIsFromGlobalCreate(transaction),
                },
                isASAPSubmitBetaEnabled,
                currentUser: {accountID: currentUserAccountID, email: currentUserEmail},
                currentUserPersonalDetails,
                currentUserLocalCurrency: currentUserPersonalDetails.localCurrencyCode ?? CONST.CURRENCY.USD,
                introSelected,
                conciergeChat,
                quickAction,
                recentWaypoints,
                draftTransactionIDs: draftTransactionIDsList,
                isSelfTourViewed,
                optimisticChatReportID,
                optimisticTransactionID,
                delegateAccountID,
                reportActionsList: undefined,
                getCurrencyDecimals,
                rules,
                // Only used for the optimistic manager of a new workspace expense report, which this skip-confirmation flow never targets (it excludes policy expense chats).
                personalDetailsByLogins: undefined,
            });
        } else {
            const existingTransactionDraft = existingTransactionID ? transactionDrafts?.[existingTransactionID] : undefined;
            requestMoney({
                isVendorMatchingBetaEnabled: ctx.isVendorMatchingBetaEnabled,
                report,
                participantParams: {
                    participant: participant ?? {},
                    payeeEmail: currentUserEmail,
                    payeeAccountID: currentUserAccountID,
                },
                transactionParams: {
                    amount: backendAmount,
                    currency: selectedCurrency,
                    created: transaction?.created ?? '',
                    merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                    attendees: transaction?.comment?.attendees,
                    reimbursable: defaultReimbursable,
                    isFromGlobalCreate: getIsFromGlobalCreate(transaction),
                },
                policyParams: {policyTagList: policyTags},
                shouldGenerateTransactionThreadReport: false,
                isASAPSubmitBetaEnabled,
                currentUserAccountIDParam: currentUserAccountID,
                currentUserEmailParam: currentUserEmail,
                transactionViolations,
                quickAction,
                policyRecentlyUsedCurrencies: policyRecentlyUsedCurrencies ?? [],
                existingTransactionDraft,
                existingTransaction: storedTransaction,
                draftTransactionIDs: draftTransactionIDsList,
                isSelfTourViewed,
                conciergeChat,
                personalDetails: allPersonalDetails,
                optimisticChatReportID,
                optimisticTransactionID,
                delegateAccountID,
                isTrackIntentUser,
                formatPhoneNumber,
                getCurrencyDecimals,
                rules,
                // Only used for the optimistic manager and next approver of a workspace expense report, which this skip-confirmation flow never targets (it excludes policy expense chats).
                personalDetailsByLogins: undefined,
                currentUserPersonalDetails,
            });
        }
        cleanupAfterSkipConfirmSubmit(overrides.shouldHandleNavigation, {
            report,
            action,
            draftTransactionIDs: draftTransactionIDsList,
            transactionID: existingTransactionID ?? optimisticTransactionID,
            isFromGlobalCreate: getIsFromGlobalCreate(transaction),
            backToReport,
            optimisticChatReportID,
            linkedTrackedExpenseReportAction: transaction?.linkedTrackedExpenseReportAction,
            isLookingAroundUser: isLookingAroundSearchRoutingActive(introSelected?.choice === CONST.ONBOARDING_CHOICES.LOOKING_AROUND, isOffline),
            isSelfDMDestination,
        });
    };
    submitWithDismissFirst({
        executeWrite: executeExpenseWrite,
        destinationReportID: isTrackExpenseSubmit ? (report?.reportID ?? selfDMReport?.reportID) : report?.reportID,
        isFromGlobalCreate: getIsFromGlobalCreate(transaction),
        isLookingAroundUser: isLookingAroundSearchRoutingActive(introSelected?.choice === CONST.ONBOARDING_CHOICES.LOOKING_AROUND, isOffline),
        isSelfDMDestination,
        telemetryContext: {
            scenario: isTrackExpenseSubmit ? CONST.TELEMETRY.SUBMIT_EXPENSE_SCENARIO.TRACK_EXPENSE : CONST.TELEMETRY.SUBMIT_EXPENSE_SCENARIO.REQUEST_MONEY_MANUAL,
            iouType,
            requestType: CONST.IOU.REQUEST_TYPE.MANUAL,
            isFromGlobalCreate: isEmptyObject(report) || !report?.reportID,
            hasReceipt: false,
        },
    });
}

function submitCreateWithReport(args: SubmitAmountArgs, ctx: SubmitAmountContext): void {
    const {report, policy, transaction, iouType, transactionID, reportID, backToReport, shouldSkipConfirmation, selectedCurrency, getCurrencyDecimals} = args;
    const {currentUserAccountID, isSplitBill, newAmount: backendAmount} = ctx;

    const participants = buildReportParticipants(args);

    if (shouldSkipConfirmation) {
        if (iouType === CONST.IOU.TYPE.PAY || iouType === CONST.IOU.TYPE.SEND) {
            submitSkipConfirmationPayment(args, ctx, participants);
            return;
        }
        const defaultReimbursable = calculateDefaultReimbursable({
            iouType,
            policy,
            policyForMovingExpenses: policy,
            participant: participants.at(0),
            transactionReportID: report?.reportID,
        });
        submitSkipConfirmationExpense(args, ctx, participants, defaultReimbursable);
        return;
    }
    if (isSplitBill && !report?.isOwnPolicyExpenseChat && report?.participants) {
        const participantAccountIDs = Object.keys(report.participants).map((accountID) => Number(accountID));
        setSplitShares(transaction, backendAmount, selectedCurrency || CONST.CURRENCY.USD, participantAccountIDs, currentUserAccountID, getCurrencyDecimals);
    }
    navigateToConfirmationAfterAssigningParticipants(transactionID, report, currentUserAccountID, iouType, reportID, backToReport);
}

function submitGlobalCreate(args: SubmitAmountArgs, ctx: SubmitAmountContext): void {
    const {
        iouType,
        transactionID,
        reportID,
        transaction,
        defaultExpensePolicy,
        personalPolicy,
        selfDMReport,
        amountOwed,
        userBillingGracePeriodEnds,
        ownerBillingGracePeriodEnd,
        allReports,
        allReportDrafts,
    } = args;
    const {currentUserAccountID, newAmount} = ctx;

    // Starting from global + menu means no participant context exists yet,
    // so we need to handle participant selection based on available workspace settings
    if (!shouldUseDefaultExpensePolicy(iouType, defaultExpensePolicy, amountOwed, userBillingGracePeriodEnds, ownerBillingGracePeriodEnd, currentUserAccountID)) {
        navigateToParticipantPageDeferred(iouType, transactionID, reportID);
        return;
    }

    const shouldAutoReport = !!defaultExpensePolicy?.autoReporting || !!personalPolicy?.autoReporting;
    const targetReport = shouldAutoReport ? getPolicyExpenseChat(currentUserAccountID, defaultExpensePolicy?.id, allReports ?? undefined) : selfDMReport;
    const transactionReportID = isSelfDM(targetReport) ? CONST.REPORT.UNREPORTED_REPORT_ID : targetReport?.reportID;
    const iouTypeTrackOrSubmit = transactionReportID === CONST.REPORT.UNREPORTED_REPORT_ID ? CONST.IOU.TYPE.TRACK : CONST.IOU.TYPE.SUBMIT;
    const isReturningFromConfirmationPage = !!transaction?.participants?.length;

    if (!isReturningFromConfirmationPage) {
        navigateToDefaultWorkspace(transactionID, transactionReportID, targetReport, currentUserAccountID, iouTypeTrackOrSubmit);
        return;
    }

    const isP2PChat = isParticipantP2P(transaction?.participants?.at(0));
    const isNegativeAmount = newAmount < 0;

    // P2P chats don't support negative amounts, so reset to default workspace when amount is negative.
    if (isP2PChat && isNegativeAmount) {
        navigateToDefaultWorkspace(transactionID, transactionReportID, targetReport, currentUserAccountID, iouTypeTrackOrSubmit);
        return;
    }

    // Preserve user's participant selection to avoid forcing them back to default workspace.
    const iouReportID = transaction?.reportID;
    const transactionAssociatedReport = getReportOrReportDraftForAmount(transaction?.reportID, allReports, allReportDrafts);
    const selectedReport = iouReportID === CONST.REPORT.UNREPORTED_REPORT_ID ? selfDMReport : transactionAssociatedReport;
    const navigationIOUType = isSelfDM(selectedReport) ? CONST.IOU.TYPE.TRACK : CONST.IOU.TYPE.SUBMIT;
    const chatReportID = selectedReport?.chatReportID ?? selectedReport?.reportID;

    navigateToExistingParticipantConfirmation(navigationIOUType, transactionID, chatReportID);
}

function submitCreateAmount(args: SubmitAmountArgs, ctx: SubmitAmountContext): void {
    const {transactionID, selectedCurrency, shouldKeepUserInput, transaction, action, policy, decimals, backTo, report, isReportArchived, iouType} = args;
    const {newAmount: amountInSmallestCurrencyUnits} = ctx;

    setMoneyRequestAmount(transactionID, amountInSmallestCurrencyUnits, selectedCurrency || CONST.CURRENCY.USD, shouldKeepUserInput, hasReceipt(transaction));

    // When the currency changes, re-apply the default tax rate for the new currency so the confirmation page and the
    // created expense reflect the currency-appropriate default (e.g. the foreign default for a foreign currency).
    // Only do this when the current tax code is still the auto-applied default for the previous currency, so a tax
    // rate the user manually selected is preserved across the currency change.
    const previousCurrency = getCurrency(transaction);
    const isCurrentTaxAutoDefault = isTaxCodeAutoDefaultForCurrency(policy, transaction, previousCurrency, transaction?.taxCode);
    const isPolicyExpenseChatParticipant = transaction?.participants?.some((participant) => participant.isPolicyExpenseChat) ?? false;

    // Mirror the tax contexts the confirmation list uses (see MoneyRequestConfirmationList's shouldShowTax): a Track
    // expense from a self-DM/default workspace isn't a policy expense chat, but the confirmation page still shows tax
    // for the track flow, so the currency recompute must run for it too. Otherwise Back → change currency → Next would
    // leave the stale previous-currency default tax on the draft.
    const isTaxEnabled = isTaxTrackingEnabled(
        isPolicyExpenseChat(report) || isPolicyExpenseChatParticipant || iouType === CONST.IOU.TYPE.TRACK || isExpenseUnreported(transaction),
        policy,
        false,
    );

    if (isMovingTransactionFromTrackExpense(action) || (isTaxEnabled && selectedCurrency !== previousCurrency && isCurrentTaxAutoDefault)) {
        const taxCode = getDefaultTaxCode(policy, transaction, selectedCurrency);
        if (taxCode) {
            setMoneyRequestTaxRate(transactionID, taxCode);
            const taxPercentage = getTaxValue(policy, transaction, taxCode) ?? '';
            const taxAmount = convertToBackendAmount(calculateTaxAmount(taxPercentage, amountInSmallestCurrencyUnits, decimals));
            setMoneyRequestTaxAmount(transactionID, taxAmount);
        }
    }

    if (backTo) {
        Navigation.goBack(backTo);
        return;
    }

    // If a reportID exists in the report object, it's because either:
    // - The user started this flow from using the + button in the composer inside a report.
    // - The user started this flow from using the global create menu by selecting the Track expense option.
    // In this case, the participants can be automatically assigned from the report and the user can skip
    // the participants step and go straight to the confirm step.
    // If the user is started this flow using the Create expense option (combined submit/track flow), they
    // should be redirected to the participants page.
    if (report?.reportID && !isReportArchived && iouType !== CONST.IOU.TYPE.CREATE) {
        submitCreateWithReport(args, ctx);
        return;
    }

    submitGlobalCreate(args, ctx);
}

/**
 * The tax a saved expense takes once its amount or currency changes. A currency change re-applies the new currency's
 * default tax rate, but only while the current rate is still the auto-applied default for the previous currency, so a
 * rate the user picked is kept (mirrors the create-flow guard in `submitCreateAmount`).
 */
function getTaxForEditedAmount(policy: OnyxEntry<OnyxTypes.Policy>, transaction: OnyxEntry<OnyxTypes.Transaction>, newAmount: number, newCurrency: string, decimals: number) {
    const transactionCurrency = getCurrency(transaction);
    const transactionTaxCode = getTransactionDetails(transaction)?.taxCode;
    const defaultTaxCode = getDefaultTaxCode(policy, transaction, newCurrency) ?? '';
    const isCurrentTaxAutoDefault = isTaxCodeAutoDefaultForCurrency(policy, transaction, transactionCurrency, transactionTaxCode);
    const isTransactionTaxCodeValid = transactionTaxCode === '' || getTaxValue(policy, transaction, transactionTaxCode ?? '') !== undefined;
    const taxCode = ((newCurrency !== transactionCurrency && isCurrentTaxAutoDefault) || !isTransactionTaxCodeValid ? defaultTaxCode : transactionTaxCode) ?? defaultTaxCode;
    const taxValue = getTaxValue(policy, transaction, taxCode) ?? '';
    const taxAmount = convertToBackendAmount(calculateTaxAmount(taxValue, newAmount, decimals));
    return {taxCode, taxValue, taxAmount};
}

type UpdateSavedExpenseAmountParams = Pick<
    SubmitAmountArgs,
    | 'translate'
    | 'policy'
    | 'transactionID'
    | 'transaction'
    | 'duplicateTransactions'
    | 'duplicateTransactionViolations'
    | 'policyCategories'
    | 'delegateAccountID'
    | 'policyRecentlyUsedCurrencies'
    | 'isTrackIntentUser'
    | 'reportPolicyTags'
    | 'getCurrencyDecimals'
    | 'getCurrencySymbol'
    | 'rules'
    | 'isASAPSubmitBetaEnabled'
    | 'isVendorMatchingBetaEnabled'
> & {
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    iouReportOwnerLogin: string | undefined;

    /** The other transactions on the expense's report. Callers that don't pass it fall back to the deprecated `getReportTransactions` until they are migrated. */
    iouReportTransactions?: OnyxTypes.Transaction[];

    /** New amount, signed and in the smallest currency unit */
    amount: number;
    currency: string;
    currentUserAccountID: number;
    currentUserEmail: string;

    /** RNVP of `parentReport` */
    parentReportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
};

/**
 * Saves a new amount and currency to a saved expense, along with the tax they work out to. Both the amount page and
 * the inline amount input on the expense view save through here, so an edit in either leaves the expense in the same state.
 */
function updateSavedExpenseAmount({
    translate,
    policy,
    transactionID,
    transaction,
    transactionThreadReport,
    parentReport,
    iouReportOwnerLogin,
    iouReportTransactions,
    amount,
    currency,
    duplicateTransactions,
    duplicateTransactionViolations,
    policyCategories,
    currentUserAccountID,
    currentUserEmail,
    isASAPSubmitBetaEnabled,
    policyRecentlyUsedCurrencies,
    delegateAccountID,
    reportPolicyTags,
    isTrackIntentUser,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
    parentReportNameValuePairs,
}: UpdateSavedExpenseAmountParams): void {
    const {taxCode, taxValue, taxAmount} = getTaxForEditedAmount(policy, transaction, amount, currency, getCurrencyDecimals(currency));

    // Reset split shares for non-split-bill edits (split-bill share recalculation is handled by the confirmation list).
    if (transaction?.splitShares) {
        resetSplitShares(transaction, amount, currency, currentUserAccountID, getCurrencyDecimals, false);
    }

    updateMoneyRequestAmountAndCurrency({
        translate,
        isVendorMatchingBetaEnabled,
        transactionID,
        transaction,
        transactionThreadReport,
        parentReport,
        iouReportOwnerLogin,
        iouReportTransactions,
        transactions: duplicateTransactions,
        transactionViolations: duplicateTransactionViolations,
        currency,
        amount,
        taxAmount,
        policy,
        taxCode,
        taxValue,
        policyCategories,
        currentUserAccountIDParam: currentUserAccountID,
        currentUserEmailParam: currentUserEmail,
        isASAPSubmitBetaEnabled,
        policyRecentlyUsedCurrencies: policyRecentlyUsedCurrencies ?? [],
        delegateAccountID,
        reportPolicyTags,
        isTrackIntentUser,
        getCurrencyDecimals,
        getCurrencySymbol,
        rules,
        parentReportNameValuePairs,
    });
}

function submitEditAmount(args: SubmitAmountArgs, ctx: SubmitAmountContext): void {
    const {
        translate,
        policy,
        selectedCurrency,
        decimals,
        transactionID,
        splitDraftTransaction,
        transaction,
        report,
        allReports,
        allReportNVPs,
        allPersonalDetails,
        navigateBack,
        getCurrencyDecimals,
        getCurrencySymbol,
        startWithLoading,
    } = args;
    const {currentTransaction, allowNegative, disableOppositeConversion, isSplitBill, currentUserAccountID, currentUserEmail, isASAPSubmitBetaEnabled, newAmount} = ctx;

    // If the value hasn't changed, don't request to save changes on the server and just close the modal
    const transactionCurrency = getCurrency(currentTransaction);
    const hasFailedScanAmountPlaceholder = isFailedScanAmountPlaceholder(currentTransaction);
    if (!hasFailedScanAmountPlaceholder && newAmount === getAmount(currentTransaction, false, false, allowNegative, disableOppositeConversion) && selectedCurrency === transactionCurrency) {
        navigateBack();
        return;
    }

    if (isSplitBill) {
        const {taxCode, taxAmount} = getTaxForEditedAmount(policy, currentTransaction, newAmount, selectedCurrency, decimals);
        setDraftSplitTransaction(
            translate,
            transactionID,
            splitDraftTransaction ?? transaction,
            {amount: newAmount, currency: selectedCurrency, taxCode, taxAmount},
            getCurrencyDecimals,
            getCurrencySymbol,
        );
        navigateBack();
        return;
    }

    const parentReport = report?.parentReportID ? allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${report.parentReportID}`] : undefined;
    const parentReportNameValuePairs = report?.parentReportID ? allReportNVPs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.parentReportID}`] : undefined;

    runWithLoading(() => {
        updateSavedExpenseAmount({
            translate,
            policy,
            transactionID,
            transaction,
            transactionThreadReport: report,
            parentReport,
            iouReportOwnerLogin: getLoginByAccountID(parentReport?.ownerAccountID, allPersonalDetails),
            amount: newAmount,
            currency: selectedCurrency,
            duplicateTransactions: args.duplicateTransactions,
            duplicateTransactionViolations: args.duplicateTransactionViolations,
            policyCategories: args.policyCategories,
            currentUserAccountID,
            currentUserEmail,
            isASAPSubmitBetaEnabled,
            policyRecentlyUsedCurrencies: args.policyRecentlyUsedCurrencies,
            delegateAccountID: args.delegateAccountID,
            reportPolicyTags: args.reportPolicyTags,
            isTrackIntentUser: args.isTrackIntentUser,
            getCurrencyDecimals,
            getCurrencySymbol,
            rules: args.rules,
            isVendorMatchingBetaEnabled: ctx.isVendorMatchingBetaEnabled,
            parentReportNameValuePairs,
        });
        navigateBack();
    }, startWithLoading);
}

function submitAmount(args: SubmitAmountArgs): void {
    const ctx = buildSubmitAmountContext(args);

    if (!ctx.isEditing) {
        // Edits to the amount from the splits page should reset the split shares.
        if (args.transaction?.splitShares) {
            resetSplitShares(args.transaction, ctx.newAmount, args.selectedCurrency, ctx.currentUserAccountID, args.getCurrencyDecimals, true);
        }
        submitCreateAmount(args, ctx);
        return;
    }

    submitEditAmount(args, ctx);
}

export {submitAmount, getIsP2PForAmount, updateSavedExpenseAmount};
export type {SubmitAmountArgs};
