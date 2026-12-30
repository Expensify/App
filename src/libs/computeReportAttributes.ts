/**
 * Computes the report attributes (name, red and green dot status, action badge and errors of every report) from their
 * Onyx dependencies, recomputing only the reports a change touched. ReportAttributesCache is its only caller.
 */
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import {buildAccountIDToNameMap, getMentionedAccountIDs} from '@hooks/useAccountIDToNameMap';
import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {OnyxKey} from '@src/ONYXKEYS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    CardList,
    PersonalDetails,
    PersonalDetailsList,
    Policy,
    Report,
    ReportAction,
    ReportActions,
    ReportAttributesDerivedValue,
    Transaction,
    TransactionViolation,
} from '@src/types/onyx';
import type {ReportAttributes} from '@src/types/onyx/DerivedValues';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import type {OnyxCollection, OnyxEntry, OnyxValue} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';

import type {DerivedSourceValues} from './actions/OnyxDerived/types';

import {hasKeyTriggeredCompute} from './actions/OnyxDerived/utils';
import {isBillPayHistoryActionType} from './BillPayReportActionUtils';
import computeReportName from './computeReportName';
import {convertToDisplayStringForLocale, convertToDisplayStringWithoutCurrencyForLocale} from './CurrencyUtils';
import {getCachedEnvironment} from './Environment/getEnvironment';
import {formatPhoneNumberWithCountryCode} from './LocalePhoneNumber';
import {translate as translateForLocale} from './Localize';
import {getIsOffline} from './NetworkState';
import Permissions from './Permissions';
import {getLoginByAccountID} from './PersonalDetailsUtils';
import {isPolicyFieldListEmpty} from './PolicyUtils';
import {canHaveOneTransactionThread, getLinkedTransactionID, getOriginalMessage, isDeletedAction, isReportPreviewAction} from './ReportActionsUtils';
import {isActionOfType} from './ReportActionTypeGuards';
import {isThread} from './ReportTypeAndStatus';
import {
    generateIsEmptyReport,
    generateReportAttributes,
    hasViolations,
    hasVisibleReportFieldViolations,
    isArchivedReport,
    isChatRoom,
    isInvoiceReport,
    isMoneyRequestReport,
    isOpenReport,
    isPolicyAdmin,
    isPolicyExpenseChat,
    isProcessingReport,
    isSupportTicket,
    isTripRoom,
    getPendingDeleteMemberAccountIDs,
    isValidReport,
} from './ReportUtils';
import SidebarUtils from './SidebarUtils';
import {buildTransactionsByReportID} from './TodosUtils';

// The name-related fields we saw for each account last time, so we can spot which accounts changed.
let previousDisplayNames: Record<string, string> = {};
let previousPersonalDetails: OnyxEntry<PersonalDetailsList> | undefined;
let hasStartedFirstFlush = false;
let previousPolicies: OnyxCollection<Policy>;
let previousReportsTransactions: Record<string, Transaction[]> | undefined;
// Mention map is rebuilt only when PERSONAL_DETAILS_LIST is a new object, since building it walks every account.
let previousAccountIDToName: Record<string, string> | undefined;
let previousAccountIDToNameSource: OnyxEntry<PersonalDetailsList> | undefined;
let previousFraudAlertReportIDs: Set<string> | undefined;
let previousCardList: OnyxEntry<CardList>;
let previousChildReportIDsWithError: Set<string> | undefined;
let previousChildReportIDsByChat: Map<string, Set<string>> | undefined;
let previousChatReportIDByChildReportID: Map<string, string> | undefined;

const RECOMPUTE_ALL = 'all' as const;

const getReportKey = (key: string) =>
    key
        .replace(ONYXKEYS.COLLECTION.REPORT_METADATA, ONYXKEYS.COLLECTION.REPORT)
        .replace(ONYXKEYS.COLLECTION.REPORT_ACTIONS, ONYXKEYS.COLLECTION.REPORT)
        .replace(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, ONYXKEYS.COLLECTION.REPORT);

const hasPolicyRelevantFieldChanged = (prev: Policy | null | undefined, next: Policy | null | undefined): boolean => {
    if (!prev && !next) {
        return false;
    }
    if (!prev || !next) {
        return true;
    }
    return (
        prev.type !== next.type ||
        prev.approvalMode !== next.approvalMode ||
        prev.reimbursementChoice !== next.reimbursementChoice ||
        prev.autoReimbursementLimit !== next.autoReimbursementLimit ||
        prev.role !== next.role ||
        prev.reimburser !== next.reimburser ||
        prev.achAccount?.reimburser !== next.achAccount?.reimburser ||
        prev.autoReimbursement?.limit !== next.autoReimbursement?.limit
    );
};

// A short string built from the fields a report name can come from: displayName, firstName and login.
// login is included because mentions in report names resolve to it (see buildAccountIDToNameMap).
const displayNameSignature = (details: PersonalDetails | null): string => JSON.stringify([details?.displayName ?? '', details?.firstName ?? '', details?.login ?? '']);

const snapshotDisplayNames = (personalDetails: PersonalDetailsList): Record<string, string> => {
    const snapshot: Record<string, string> = {};
    for (const key of Object.keys(personalDetails)) {
        snapshot[key] = displayNameSignature(personalDetails[key]);
    }
    return snapshot;
};

// Remembers the personal details we just used, so the next change can be compared against them.
// Updating both variables together here keeps them from getting out of sync.
const commitDisplayNamesBaseline = (personalDetails: OnyxEntry<PersonalDetailsList>, snapshot: Record<string, string>) => {
    previousDisplayNames = snapshot;
    previousPersonalDetails = personalDetails;
};

// Records the current names the first time we have them on a pass that wasn't itself a personal-details
// change. The report names already match these names, so there's nothing to recompute — we just save them
// so the next personal-details change can be compared and narrowed to the reports it actually affects.
const seedDisplayNamesBaseline = (personalDetails: OnyxEntry<PersonalDetailsList>) => {
    if (!personalDetails || previousPersonalDetails === personalDetails || Object.keys(previousDisplayNames).length > 0) {
        return;
    }
    commitDisplayNamesBaseline(personalDetails, snapshotDisplayNames(personalDetails));
};

// Works out which accounts had a name change since last time. Returns the set of those accountIDs, or null
// when nothing changed, or 'all' when there's no previous data to compare against yet and every report needs
// refreshing.
const getDisplayNameChanges = (personalDetails: OnyxEntry<PersonalDetailsList>): Set<number> | typeof RECOMPUTE_ALL | null => {
    if (!personalDetails) {
        return null;
    }

    if (previousPersonalDetails === personalDetails) {
        return null;
    }

    const hadBaseline = Object.keys(previousDisplayNames).length > 0;
    const nextSnapshot: Record<string, string> = {};
    const changedAccountIDs = new Set<number>();

    // Build the new snapshot and compare it against the old one in the same loop.
    for (const key of Object.keys(personalDetails)) {
        const signature = displayNameSignature(personalDetails[key]);
        nextSnapshot[key] = signature;
        if (hadBaseline && signature !== previousDisplayNames[key]) {
            changedAccountIDs.add(Number(key));
        }
    }
    // An account that existed before but is gone now also affects any report name that used it.
    if (hadBaseline) {
        for (const key of Object.keys(previousDisplayNames)) {
            if (!(key in nextSnapshot)) {
                changedAccountIDs.add(Number(key));
            }
        }
    }

    commitDisplayNamesBaseline(personalDetails, nextSnapshot);

    if (!hadBaseline) {
        return Object.keys(nextSnapshot).length > 0 ? RECOMPUTE_ALL : null;
    }
    return changedAccountIDs.size > 0 ? changedAccountIDs : null;
};

// Shared by the places in this file that need a report's parent action.
const getParentReportAction = (report: Report, reportActions: OnyxCollection<ReportActions>): ReportAction | undefined => {
    if (!report.parentReportActionID) {
        return undefined;
    }
    return reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`]?.[report.parentReportActionID];
};

// A value is an accountID, or HTML that can mention one. Numbers that aren't accountIDs (like amounts) can match too,
// which only costs an extra recompute.
const doesValueReferenceAccountIDs = (value: unknown, accountIDs: Set<number>): boolean => {
    if (typeof value === 'string') {
        return getMentionedAccountIDs(value).some((accountID) => accountIDs.has(accountID));
    }
    return typeof value === 'number' && accountIDs.has(value);
};

// A thread is named after its parent action, which can name its actor, users it mentions, accounts in its
// originalMessage (like an approver), or, for payment actions, the parent report's submitter. We also check the
// thread's own name, because a task is named after its title, which can mention users and changes when edited.
const doesThreadNameReferenceAccountIDs = (report: Report, accountIDs: Set<number>, reports: OnyxCollection<Report>, reportActions: OnyxCollection<ReportActions>): boolean => {
    const parentReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${report.parentReportID}`];
    const parentReportAction = getParentReportAction(report, reportActions);
    const originalMessage: unknown = getOriginalMessage(parentReportAction);
    const originalMessageValues: unknown[] = originalMessage && typeof originalMessage === 'object' ? Object.values(originalMessage) : [];
    return [
        report.reportName,
        parentReportAction?.actorAccountID,
        parentReportAction?.delegateAccountID,
        parentReport?.ownerAccountID,
        parentReport?.billSenderAccountID,
        ...[parentReportAction?.message].flat().map((message) => message?.html),
        ...originalMessageValues.flat(),
    ].some((value) => doesValueReferenceAccountIDs(value, accountIDs));
};

// True when the report's name could depend on one of these accounts. We look at the accounts stored on the report and,
// for a thread, the accounts its name can come from.
const reportReferencesAccountIDs = (report: Report, accountIDs: Set<number>, reports: OnyxCollection<Report>, reportActions: OnyxCollection<ReportActions>): boolean => {
    if (report.ownerAccountID !== undefined && accountIDs.has(report.ownerAccountID)) {
        return true;
    }
    if (report.managerID !== undefined && accountIDs.has(report.managerID)) {
        return true;
    }
    if (report.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL && accountIDs.has(report.invoiceReceiver.accountID)) {
        return true;
    }
    for (const participantID of Object.keys(report.participants ?? {})) {
        if (accountIDs.has(Number(participantID))) {
            return true;
        }
    }
    // A thread can be named after its parent action. Tasks are threads too. Money reports also have a parent action
    // (REPORT_PREVIEW, or CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS), but their names don't come from it.
    return isThread(report) && !isMoneyRequestReport(report) && !isInvoiceReport(report) && doesThreadNameReferenceAccountIDs(report, accountIDs, reports, reportActions);
};

// A thread on a bill's or invoice's history is named after the vendor or receiver, who are stored on the parent report or its submission.
const isBillPayThreadReferencingAccountIDs = (report: Report, reports: OnyxCollection<Report>, reportActions: OnyxCollection<ReportActions>, accountIDs: Set<number>): boolean => {
    const parentReport = report.parentReportID ? reports?.[`${ONYXKEYS.COLLECTION.REPORT}${report.parentReportID}`] : undefined;
    if (parentReport?.type !== CONST.REPORT.TYPE.BILL && parentReport?.type !== CONST.REPORT.TYPE.INVOICE) {
        return false;
    }
    const parentAction = report.parentReportActionID ? reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`]?.[report.parentReportActionID] : undefined;
    const submittedTo =
        isActionOfType(parentAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED) || isActionOfType(parentAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED)
            ? getOriginalMessage(parentAction)?.submittedTo
            : undefined;
    return (
        reportReferencesAccountIDs(parentReport, accountIDs, reports, reportActions) ||
        (parentReport.billSenderAccountID !== undefined && accountIDs.has(parentReport.billSenderAccountID)) ||
        (submittedTo !== undefined && accountIDs.has(submittedTo))
    );
};

// A chat's actions keep the same object until they change, so each chat's index is reused across computes.
const previewActionsByChatReportActions = new WeakMap<ReportActions, Map<string, ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>>();

// Keeps the first preview action for each child report, the one getReportPreviewReportAction finds.
const getPreviewActionsByChildReportID = (chatReportActions: ReportActions) => {
    const cachedPreviewActions = previewActionsByChatReportActions.get(chatReportActions);
    if (cachedPreviewActions) {
        return cachedPreviewActions;
    }
    const previewActions = new Map<string, ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>();
    for (const reportAction of Object.values(chatReportActions)) {
        if (!reportAction || !isReportPreviewAction(reportAction)) {
            continue;
        }
        const linkedReportID = getOriginalMessage(reportAction)?.linkedReportID;
        if (linkedReportID && !previewActions.has(linkedReportID)) {
            previewActions.set(linkedReportID, reportAction);
        }
    }
    previewActionsByChatReportActions.set(chatReportActions, previewActions);
    return previewActions;
};

// Returns the report-preview action ID of the oldest child in `reportIDs` matching `predicate`
// (oldest by preview-action creation time), or undefined when none match.
const getOldestPreviewActionID = (
    reportIDs: Iterable<string> | undefined,
    reports: OnyxCollection<Report>,
    chatReportActions: OnyxEntry<ReportActions>,
    predicate?: (childReport: OnyxEntry<Report>) => boolean,
) => {
    if (!chatReportActions) {
        return undefined;
    }
    // A busy chat has thousands of actions, so they're indexed once instead of searched again for every child.
    const previewActionsByChildReportID = getPreviewActionsByChildReportID(chatReportActions);
    let oldestCreated: string | undefined;
    let targetReportActionID: string | undefined;
    for (const childReportID of reportIDs ?? []) {
        if (predicate && !predicate(reports?.[`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`])) {
            continue;
        }
        const reportPreviewAction = previewActionsByChildReportID.get(childReportID);
        if (!reportPreviewAction) {
            continue;
        }
        // Ties go to the lower reportActionID, so the pick doesn't depend on the order reports were stored in.
        const isOlder = oldestCreated === undefined || reportPreviewAction.created < oldestCreated;
        const isSameAgeWithLowerID = !!targetReportActionID && reportPreviewAction.created === oldestCreated && reportPreviewAction.reportActionID < targetReportActionID;
        if (isOlder || isSameAgeWithLowerID) {
            oldestCreated = reportPreviewAction.created;
            targetReportActionID = reportPreviewAction.reportActionID;
        }
    }
    return targetReportActionID;
};

// The child's own brickRoadStatus is hidden when its workspace chat is accessible, so needsParentChatErrorPropagation is read too.
const needsErrorOnParentChat = (report: OnyxEntry<Report>, attributes: ReportAttributesDerivedValue['reports'][string] | undefined) =>
    !!report?.reportID &&
    !!report.chatReportID &&
    report.reportID !== report.chatReportID &&
    (!!attributes?.needsParentChatErrorPropagation || attributes?.brickRoadStatus === CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);

const getParentChatReportID = (report: OnyxEntry<Report>) => (report?.reportID && report.chatReportID && report.reportID !== report.chatReportID ? report.chatReportID : undefined);

const isActionable = (childReport: OnyxEntry<Report>) => isOpenReport(childReport) || isProcessingReport(childReport);

// Open/processing and the user still needs to fix a violation on it. Violations are read directly from
// transactionViolations so this works even when owner data is absent (e.g. masked Onyx exports).
const needsViolationFix = (
    childReport: OnyxEntry<Report>,
    childReportOwnerLogin: string | undefined,
    policies: OnyxCollection<Policy>,
    transactionViolations: OnyxCollection<TransactionViolation[]>,
    currentUserAccountID: number,
    currentUserEmail: string,
) => {
    if (!childReport || !isActionable(childReport)) {
        return false;
    }
    const childPolicy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${childReport.policyID}`];
    return hasViolations(childReport.reportID, transactionViolations, currentUserAccountID, currentUserEmail, true, undefined, childReport, childReportOwnerLogin, childPolicy);
};

// Every Onyx value the report attributes are computed from, in the order compute takes them.
const REPORT_ATTRIBUTES_DEPENDENCIES = [
    ONYXKEYS.COLLECTION.REPORT,
    ONYXKEYS.NVP_PREFERRED_LOCALE,
    ONYXKEYS.COUNTRY_CODE,
    ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
    ONYXKEYS.COLLECTION.REPORT_ACTIONS,
    ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
    ONYXKEYS.COLLECTION.TRANSACTION,
    ONYXKEYS.PERSONAL_DETAILS_LIST,
    ONYXKEYS.SESSION,
    ONYXKEYS.COLLECTION.POLICY,
    ONYXKEYS.COLLECTION.POLICY_TAGS,
    ONYXKEYS.CONCIERGE_REPORT_ID,
    ONYXKEYS.NVP_INTRO_SELECTED,
    ONYXKEYS.COLLECTION.REPORT_METADATA,
    ONYXKEYS.CURRENCY_LIST,
    ONYXKEYS.COLLECTION.RULE,
    ONYXKEYS.CARD_LIST,
    ONYXKEYS.BETAS,
    ONYXKEYS.BETA_CONFIGURATION,
    ONYXKEYS.BETA_OVERRIDES,
    ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW,
] as const;

type ReportAttributesDependencies = typeof REPORT_ATTRIBUTES_DEPENDENCIES;

// Mapping over a type parameter keeps the result a tuple; mapping over the concrete tuple type would not.
type DependencyValues<Dependencies extends readonly OnyxKey[]> = {
    -readonly [Index in keyof Dependencies]: OnyxValue<Dependencies[Index]>;
};

type ReportAttributesDependencyValues = DependencyValues<ReportAttributesDependencies>;

/** What changed since the previous compute: the changed collection members, and every dependency that changed. */
type ReportAttributesComputeContext = {
    currentValue?: ReportAttributesDerivedValue;
    sourceValues?: DerivedSourceValues<ReportAttributesDependencies>;
    triggeredKeys?: Set<OnyxKey>;
};

// The errors are rebuilt on every compute, but their values are the messages stored on the report and its actions.
const areReportErrorsEqual = (previous: Errors, next: Errors): boolean => {
    const previousKeys = Object.keys(previous);
    return previousKeys.length === Object.keys(next).length && previousKeys.every((key) => key in next && previous[key] === next[key]);
};

// Lists every ReportAttributes field, so a field added to the type fails the typecheck until it's compared below.
const REPORT_ATTRIBUTES_FIELDS: Record<keyof ReportAttributes, true> = {
    reportName: true,
    rawReportName: true,
    isEmpty: true,
    brickRoadStatus: true,
    requiresAttention: true,
    actionBadge: true,
    actionTargetReportActionID: true,
    reportErrors: true,
    oneTransactionThreadReportID: true,
    needsParentChatErrorPropagation: true,
};

const REPORT_ATTRIBUTES_FIELD_NAMES = ObjectUtils.typedKeys(REPORT_ATTRIBUTES_FIELDS);

const areReportAttributesEqual = (previous: ReportAttributes, next: ReportAttributes): boolean =>
    REPORT_ATTRIBUTES_FIELD_NAMES.every((field) => (field === 'reportErrors' ? areReportErrorsEqual(previous.reportErrors, next.reportErrors) : previous[field] === next[field]));

/**
 * Computes the report attributes map (name, RBR/GBR status and action badge for every report). From the changed
 * collection members it works out which reports need recomputing and reuses the rest of `currentValue`.
 */
function computeReportAttributes(
    [
        reports,
        preferredLocale,
        countryCodeByIP,
        transactionViolations,
        reportActions,
        reportNameValuePairs,
        transactions,
        personalDetails,
        session,
        policies,
        policyTags,
        conciergeReportID,
        introSelected,
        reportMetadata,
        currencyList,
        rules,
        cardList,
        betas,
        betaConfiguration,
        betaOverrides,
        singleExpenseReportView,
    ]: ReportAttributesDependencyValues,
    {currentValue, sourceValues, triggeredKeys}: ReportAttributesComputeContext,
): ReportAttributesDerivedValue {
    // Read the in-memory offline state directly. Going offline doesn't trigger a recompute.
    const isOffline = getIsOffline();
    const dateFnsLocale = IntlStore.getDateFnsLocale(preferredLocale);
    const translate: LocalizedTranslate = (path, ...parameters) => translateForLocale(preferredLocale, path, ...parameters);
    const formatPhoneNumber: LocaleContextProps['formatPhoneNumber'] = (phoneNumber) => formatPhoneNumberWithCountryCode(phoneNumber, countryCodeByIP ?? CONST.DEFAULT_COUNTRY_CODE);
    const getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'] = (currencyCode) => currencyList?.[currencyCode ?? '']?.decimals ?? CONST.DEFAULT_CURRENCY_DECIMALS;
    const getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'] = (currencyCode) => currencyList?.[currencyCode]?.symbol;
    const convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'] = (amountInCents, currencyCode) =>
        convertToDisplayStringForLocale(preferredLocale, amountInCents, currencyCode, getCurrencyDecimals);
    const convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'] = (amountInCents, currencyCode = CONST.CURRENCY.USD) =>
        convertToDisplayStringWithoutCurrencyForLocale(preferredLocale, amountInCents, currencyCode, getCurrencyDecimals);
    // Check if display names changed when personal details are updated
    let displayNameChanges: Set<number> | typeof RECOMPUTE_ALL | null = null;
    // The first flush saves the names; later flushes, including its retry after a throw, diff against them.
    const isFirstFlush = !sourceValues && !hasStartedFirstFlush;
    hasStartedFirstFlush = true;
    if (!isFirstFlush && hasKeyTriggeredCompute(ONYXKEYS.PERSONAL_DETAILS_LIST, triggeredKeys)) {
        displayNameChanges = getDisplayNameChanges(personalDetails);

        // Only short-circuit when personal details were the sole trigger; coalescing can batch them
        // with report/transaction changes, and returning early would drop those.
        const personalDetailsIsOnlyTrigger = triggeredKeys?.size === 1;
        if (!displayNameChanges && personalDetailsIsOnlyTrigger && currentValue) {
            return currentValue;
        }
    } else {
        // Save the current names now, so the first real name change can be narrowed to the reports it affects.
        seedDisplayNamesBaseline(personalDetails);
    }

    // Seed the policy value-baseline on the startup flush (policies from disk, no POLICY trigger). Without
    // it the first POLICY trigger has no baseline and treats every policy as changed. See getCollectionDelta.
    if (previousPolicies === undefined && policies && !hasKeyTriggeredCompute(ONYXKEYS.COLLECTION.POLICY, triggeredKeys)) {
        previousPolicies = policies;
    }

    // A full recompute is needed when locale changes (report names are locale-dependent) or display names change.
    // We compare preferredLocale against currentValue?.locale so that a locale write that keeps the locale the
    // attributes were computed in does not trigger an unnecessary full recompute.
    const needsFullRecompute =
        (hasKeyTriggeredCompute(ONYXKEYS.NVP_PREFERRED_LOCALE, triggeredKeys) && preferredLocale !== currentValue?.locale) ||
        displayNameChanges === RECOMPUTE_ALL ||
        hasKeyTriggeredCompute(ONYXKEYS.CONCIERGE_REPORT_ID, triggeredKeys) ||
        hasKeyTriggeredCompute(ONYXKEYS.NVP_INTRO_SELECTED, triggeredKeys) ||
        // Amount-bearing report names format with the currency list's decimals/symbols, so names computed before
        // the list arrived (or with a stale list) must all be redone. This loads roughly once per session.
        hasKeyTriggeredCompute(ONYXKEYS.CURRENCY_LIST, triggeredKeys) ||
        // The trip Approve badges show only with the TravelApproval beta, so a beta change can add or remove them anywhere
        hasKeyTriggeredCompute(ONYXKEYS.BETAS, triggeredKeys) ||
        hasKeyTriggeredCompute(ONYXKEYS.BETA_CONFIGURATION, triggeredKeys) ||
        hasKeyTriggeredCompute(ONYXKEYS.BETA_OVERRIDES, triggeredKeys);
    const isTravelApprovalEnabled = Permissions.isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL, betas, betaConfiguration, betaOverrides, getCachedEnvironment());
    const shouldUseSingleExpenseTableView = singleExpenseReportView === CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE;

    // Use a full scan when there are no cached attributes to update.
    const shouldUseIncrementalUpdates = !!currentValue?.reports && Object.keys(currentValue.reports).length > 0 && !needsFullRecompute;
    // A queued report always needs its attributes recomputed. The boolean tracks whether its name needs recomputing too.
    const reportKeysToRecompute = new Map<string, boolean>();
    if (shouldUseIncrementalUpdates && reports) {
        const reportUpdates = sourceValues?.[ONYXKEYS.COLLECTION.REPORT] ?? {};
        const reportMetadataUpdates = sourceValues?.[ONYXKEYS.COLLECTION.REPORT_METADATA] ?? {};
        const reportActionsUpdates = sourceValues?.[ONYXKEYS.COLLECTION.REPORT_ACTIONS] ?? {};
        const reportNameValuePairsUpdates = sourceValues?.[ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS] ?? {};
        for (const collection of [reportUpdates, reportMetadataUpdates, reportActionsUpdates, reportNameValuePairsUpdates]) {
            for (const key of Object.keys(collection)) {
                reportKeysToRecompute.set(getReportKey(key), true);
            }
        }

        for (const actions of Object.values(reportActionsUpdates)) {
            for (const reportAction of Object.values(actions ?? {})) {
                if (reportAction?.childReportID) {
                    reportKeysToRecompute.set(`${ONYXKEYS.COLLECTION.REPORT}${reportAction.childReportID}`, true);
                }
            }
        }

        // A thread on a bill's or linked invoice's history is named after it, so it follows the parent report and its bill link.
        // The bill link can arrive or go away, so any invoice name-value pair change counts.
        for (const updates of [reportUpdates, reportNameValuePairsUpdates]) {
            const isReportUpdate = updates === reportUpdates;
            for (const key in updates) {
                if (!Object.hasOwn(updates, key)) {
                    continue;
                }
                const parentReportKey = isReportUpdate ? key : getReportKey(key);
                // A report that changed together with its name-value pairs was already handled in the first pass.
                if (!isReportUpdate && Object.hasOwn(reportUpdates, parentReportKey)) {
                    continue;
                }
                const parentReportType = reports[parentReportKey]?.type;
                if (parentReportType !== CONST.REPORT.TYPE.BILL && parentReportType !== CONST.REPORT.TYPE.INVOICE) {
                    continue;
                }
                for (const reportAction of Object.values(reportActions?.[parentReportKey.replace(ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.COLLECTION.REPORT_ACTIONS)] ?? {})) {
                    if (isBillPayHistoryActionType(reportAction) && reportAction.childReportID) {
                        reportKeysToRecompute.set(`${ONYXKEYS.COLLECTION.REPORT}${reportAction.childReportID}`, true);
                    }
                }
            }
        }

        // A display name change only affects the reports that reference the account.
        if (displayNameChanges instanceof Set) {
            for (const reportKey of Object.keys(reports)) {
                const report = reports[reportKey];
                if (
                    report &&
                    (reportReferencesAccountIDs(report, displayNameChanges, reports, reportActions) ||
                        isBillPayThreadReferencingAccountIDs(report, reports, reportActions, displayNameChanges))
                ) {
                    reportKeysToRecompute.set(reportKey, true);
                }
            }
        }

        // The single-expense view decides whether a report with one expense shows that expense's thread inside itself
        // (oneTransactionThreadReportID), so recheck those reports. Their names don't depend on it.
        if (hasKeyTriggeredCompute(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, triggeredKeys)) {
            for (const reportKey of Object.keys(reports)) {
                if (!reportKeysToRecompute.has(reportKey) && canHaveOneTransactionThread(reports[reportKey]?.type)) {
                    reportKeysToRecompute.set(reportKey, false);
                }
            }
        }
    }

    if (hasKeyTriggeredCompute(ONYXKEYS.COLLECTION.POLICY, triggeredKeys)) {
        if (shouldUseIncrementalUpdates && reports) {
            // Policy updated — only recompute reports whose relevant fields actually changed
            const changedPolicyIDs = new Set<string>();
            const nameChangedPolicyIDs = new Set<string>();
            const threadNameChangedPolicyIDs = new Set<string>();
            const emptyNameChangedPolicyIDs = new Set<string>();
            for (const key of Object.keys(sourceValues?.[ONYXKEYS.COLLECTION.POLICY] ?? {})) {
                const prevPolicy = previousPolicies?.[key];
                const nextPolicy = policies?.[key];
                // `name`/`achAccount` feed report names but aren't in hasPolicyRelevantFieldChanged, so a
                // name-only change (e.g. workspace rename) would be skipped and leave the cached name stale.
                const nameChanged = prevPolicy?.name !== nextPolicy?.name || prevPolicy?.achAccount?.accountNumber !== nextPolicy?.achAccount?.accountNumber;
                // `approvalMode`/`role` feed only thread names (shouldShowMarkAsDone, isPolicyAdmin) and
                // `fieldList` emptiness only empty-named money-request reports (getMoneyRequestReportName).
                // Limit name recomputes to the reports that read these fields, since a single update can deliver `fieldList` for every policy.
                const threadNameChanged = prevPolicy?.approvalMode !== nextPolicy?.approvalMode || prevPolicy?.role !== nextPolicy?.role;
                const emptyNameChanged = isPolicyFieldListEmpty(prevPolicy ?? undefined) !== isPolicyFieldListEmpty(nextPolicy ?? undefined);
                if (!hasPolicyRelevantFieldChanged(prevPolicy, nextPolicy) && !nameChanged && !emptyNameChanged) {
                    continue;
                }
                const policyID = key.replace(ONYXKEYS.COLLECTION.POLICY, '');
                changedPolicyIDs.add(policyID);
                if (nameChanged) {
                    nameChangedPolicyIDs.add(policyID);
                }
                if (threadNameChanged) {
                    threadNameChangedPolicyIDs.add(policyID);
                }
                if (emptyNameChanged) {
                    emptyNameChangedPolicyIDs.add(policyID);
                }
            }
            if (changedPolicyIDs.size > 0) {
                for (const reportKey of Object.keys(reports)) {
                    const report = reports[reportKey];
                    if (!report) {
                        continue;
                    }
                    // An invoice follows its receiver workspace. The invoice room carries the receiver
                    // on itself; a child invoice report doesn't, so we read it from its parent room
                    // (chatReportID) — the same place computeReportName looks for the invoice name.
                    const ownReceiverPolicyID = report.invoiceReceiver && 'policyID' in report.invoiceReceiver ? report.invoiceReceiver.policyID : undefined;
                    const room = report.chatReportID ? reports?.[`${ONYXKEYS.COLLECTION.REPORT}${report.chatReportID}`] : undefined;
                    const roomReceiverPolicyID = room?.invoiceReceiver && 'policyID' in room.invoiceReceiver ? room.invoiceReceiver.policyID : undefined;
                    const receiverPolicyChanged =
                        (!!ownReceiverPolicyID && changedPolicyIDs.has(ownReceiverPolicyID)) || (!!roomReceiverPolicyID && changedPolicyIDs.has(roomReceiverPolicyID));

                    // The report's own policy — the sender workspace for an invoice.
                    if (report.policyID && changedPolicyIDs.has(report.policyID)) {
                        const isThreadNameAffected = threadNameChangedPolicyIDs.has(report.policyID) && !!report.parentReportActionID;
                        const isEmptyNameAffected =
                            emptyNameChangedPolicyIDs.has(report.policyID) && !report.reportName && (report.type === CONST.REPORT.TYPE.EXPENSE || report.type === CONST.REPORT.TYPE.IOU);
                        const needsNameRecompute = nameChangedPolicyIDs.has(report.policyID) || receiverPolicyChanged || isThreadNameAffected || isEmptyNameAffected;
                        if (needsNameRecompute || !reportKeysToRecompute.has(reportKey)) {
                            reportKeysToRecompute.set(reportKey, needsNameRecompute);
                        }
                        continue;
                    }
                    if (receiverPolicyChanged) {
                        reportKeysToRecompute.set(reportKey, true);
                    }
                }
            }
        }
        previousPolicies = policies;
    }

    // A card's live fraud decides the fraud alert green dot on the report its fraudAlertReportID points at.
    // Clearing possibleFraud drops that ID from the card, so the previous IDs are needed to refresh the report.
    const cardChangedReportKeys: string[] = [];

    const isFirstCompute = previousFraudAlertReportIDs === undefined;
    if (isFirstCompute || previousCardList !== cardList) {
        const fraudAlertReportIDs = new Set<string>();
        for (const card of Object.values(cardList ?? {})) {
            const reportID = card?.nameValuePairs?.possibleFraud?.fraudAlertReportID;
            if (reportID) {
                fraudAlertReportIDs.add(String(reportID));
            }
        }
        for (const reportID of new Set([...(previousFraudAlertReportIDs ?? []), ...fraudAlertReportIDs])) {
            cardChangedReportKeys.push(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        }
        previousFraudAlertReportIDs = fraudAlertReportIDs;
        previousCardList = cardList;
    }

    if (!reports) {
        return currentValue ?? {reports: {}, locale: null};
    }

    const transactionsUpdates = sourceValues?.[ONYXKEYS.COLLECTION.TRANSACTION];
    const transactionViolationsUpdates = sourceValues?.[ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS];
    const policyTagsUpdates = sourceValues?.[ONYXKEYS.COLLECTION.POLICY_TAGS];

    if (shouldUseIncrementalUpdates) {
        // Collect parents before adding card reports because a card-only change doesn't affect the parent chat.
        const parentChatReportKeys = new Set<string>();
        for (const reportKey of reportKeysToRecompute.keys()) {
            const report = reports[reportKey];
            if (report?.chatReportID && report.reportID !== report.chatReportID) {
                parentChatReportKeys.add(`${ONYXKEYS.COLLECTION.REPORT}${report.chatReportID}`);
            }
            // A trip room has no chatReportID, its trip preview sits in the workspace chat it points to as its parent
            if (isTravelApprovalEnabled && isTripRoom(report) && report?.parentReportID) {
                parentChatReportKeys.add(`${ONYXKEYS.COLLECTION.REPORT}${report.parentReportID}`);
            }
        }
        for (const reportKey of cardChangedReportKeys) {
            if (!reportKeysToRecompute.has(reportKey)) {
                reportKeysToRecompute.set(reportKey, false);
            }
        }
        // Queue parents after card reports so a chat already queued for a fraud alert can still reuse its name.
        for (const reportKey of parentChatReportKeys) {
            if (!reportKeysToRecompute.has(reportKey)) {
                reportKeysToRecompute.set(reportKey, true);
            }
        }

        if (reportKeysToRecompute.size === 0 && !transactionsUpdates && !transactionViolationsUpdates && !policyTagsUpdates) {
            return currentValue ?? {reports: {}, locale: null};
        }

        if (!!transactionsUpdates || !!transactionViolationsUpdates) {
            const transactionReportKeys = new Set<string>();
            if (transactionsUpdates) {
                const updatedTransactionIDs = new Set<string>();
                for (const [key, transaction] of Object.entries(transactionsUpdates)) {
                    updatedTransactionIDs.add(key.replace(ONYXKEYS.COLLECTION.TRANSACTION, ''));
                    if (transaction?.reportID) {
                        transactionReportKeys.add(`${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}`);
                    }
                }

                if (updatedTransactionIDs.size > 0) {
                    for (const report of Object.values(reports)) {
                        if (!report?.reportID || !report.parentReportID || !report.parentReportActionID) {
                            continue;
                        }

                        const parentReportAction = getParentReportAction(report, reportActions);
                        const linkedTransactionID = getLinkedTransactionID(parentReportAction);
                        if (linkedTransactionID && updatedTransactionIDs.has(linkedTransactionID)) {
                            transactionReportKeys.add(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`);
                        }
                    }
                }
            }
            if (transactionViolationsUpdates) {
                const violationParentChatKeys = new Set<string>();
                for (const key of Object.keys(transactionViolationsUpdates)) {
                    const transactionID = key.replace(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, '');
                    const reportID = transactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]?.reportID;
                    if (!reportID) {
                        continue;
                    }

                    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}`;
                    transactionReportKeys.add(reportKey);
                    const chatReportID = reports[reportKey]?.chatReportID;
                    if (chatReportID) {
                        violationParentChatKeys.add(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`);
                    }
                }
                // A violation affects the report's parent chat, whose own parent may also need refreshing below.
                for (const reportKey of violationParentChatKeys) {
                    transactionReportKeys.add(reportKey);
                }
            }

            // A transaction change (e.g. a card expense going from pending to posted) can flip whether its
            // expense report requires attention, but the to-do/GBR render on the parent workspace chat.
            // Enqueue those parent chats too so their attributes don't stay stale after the transaction updates.
            const transactionParentChatKeys = new Set<string>();
            for (const reportKey of transactionReportKeys) {
                // Transactions can also change thread and expense report names.
                reportKeysToRecompute.set(reportKey, true);
                const chatReportID = reports[reportKey]?.chatReportID;
                if (chatReportID) {
                    transactionParentChatKeys.add(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`);
                }
            }
            for (const reportKey of transactionParentChatKeys) {
                reportKeysToRecompute.set(reportKey, true);
            }
        }
        if (policyTagsUpdates) {
            const changedPolicyIDs = new Set(Object.keys(policyTagsUpdates).map((key) => key.replace(ONYXKEYS.COLLECTION.POLICY_TAGS, '')));
            for (const report of Object.values(reports)) {
                if (!report?.policyID || !changedPolicyIDs.has(report.policyID)) {
                    continue;
                }
                // Policy tags feed thread names.
                reportKeysToRecompute.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, true);
            }
        }
    }
    const getReportKeysToIterate = () => (shouldUseIncrementalUpdates ? reportKeysToRecompute.keys() : Object.keys(reports));
    // Only regroup transactions by reportID when the TRANSACTION collection itself changed - this rebuild
    // otherwise re-runs over every transaction on every recompute (e.g. a REPORT_ACTIONS-only update),
    // even though the grouping it produces couldn't have changed. `!sourceValues` also forces a rebuild:
    // it signals a full recompute (e.g. Onyx.clear() on logout), and without it this cache would keep
    // serving the previous session's stale transaction groupings until a TRANSACTION update happened to fire.
    if (!previousReportsTransactions || !sourceValues || hasKeyTriggeredCompute(ONYXKEYS.COLLECTION.TRANSACTION, triggeredKeys)) {
        previousReportsTransactions = buildTransactionsByReportID(transactions);
    }
    const reportsTransactions = previousReportsTransactions;

    if (!previousAccountIDToName || previousAccountIDToNameSource !== personalDetails) {
        previousAccountIDToName = buildAccountIDToNameMap(personalDetails ?? undefined);
        previousAccountIDToNameSource = personalDetails;
    }
    const accountIDToName = previousAccountIDToName;

    const reportAttributes: ReportAttributesDerivedValue['reports'] = currentValue?.reports ? {...currentValue.reports} : {};
    for (const key of getReportKeysToIterate()) {
        // source value sends partial data, so we need an entire report object to do computations
        const report = reports[key];

        if (!report || !isValidReport(report)) {
            const reportID = key.replace(ONYXKEYS.COLLECTION.REPORT, '');
            if (reportAttributes[reportID]) {
                delete reportAttributes[reportID];
            }
            continue;
        }

        const chatReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${report.chatReportID}`];
        const reportNameValuePair = reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`];
        const reportActionsList = reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`];
        const isReportArchived = isArchivedReport(reportNameValuePair);
        const reportReportMetadata = reportMetadata?.[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`];
        const {
            hasAnyViolations,
            requiresAttention,
            reportErrors,
            oneTransactionThreadReportID,
            actionBadge: actionGreenBadge,
            actionTargetReportActionID: actionGreenTargetReportActionID,
        } = generateReportAttributes({
            report,
            chatReport,
            reportActions,
            transactionViolations,
            isReportArchived,
            allTransactions: transactions,
            reports,
            policies,
            reportMetadata: reportReportMetadata,
            cardList,
            currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            currentUserLogin: session?.email ?? '',
            isOffline,
            reportsTransactions,
            allReportNameValuePairs: reportNameValuePairs,
            isTravelApprovalEnabled,
            shouldUseSingleExpenseTableView,
        });

        const policy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
        const hasFieldViolations = hasVisibleReportFieldViolations(
            report,
            policy,
            session?.accountID,
            rules,
            getLoginByAccountID(report.ownerAccountID, personalDetails),
            getLoginByAccountID(report.managerID, personalDetails),
            reportNameValuePair,
            reportActionsList ?? {},
        );

        let brickRoadStatus;
        let actionBadge;
        let actionTargetReportActionID;
        let needsParentChatErrorPropagation = false;
        const reasonAndReportAction = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
            report,
            policy,
            chatReport,
            reportActions: reportActionsList,
            hasViolations: hasAnyViolations || hasFieldViolations,
            reportErrors,
            transactions,
            isOffline,
            currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            transactionViolations,
            isReportArchived: !!isReportArchived,
            reports,
        });

        // When the report is ready to submit, always show the green Submit badge
        // regardless of violations — the user can submit without fix.
        const willShowGreenSubmit = requiresAttention && actionGreenBadge === CONST.REPORT.ACTION_BADGE.SUBMIT;

        // if report has errors or violations, show red dot
        // Also skip setting ERROR when we'll show the green Submit badge — let the user submit without fix.
        if (!isSupportTicket(report) && reasonAndReportAction && !willShowGreenSubmit) {
            needsParentChatErrorPropagation = true;

            // RBR/Fix mirrors GBR's access rule: only show on the child when the user can't already
            // see it on the parent workspace chat. The parent still gets ERROR/FIX through the
            // propagation loop below, so the actionable indicator surfaces on the workspace chat row
            // (which is where C+ wants it). Skips when the chat parent isn't accessible to the user.
            const chatPolicy = chatReport?.policyID ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${chatReport.policyID}`] : undefined;
            const isChildOfAccessiblePolicyExpenseChat = !!chatReport && isPolicyExpenseChat(chatReport) && (!!chatReport.isOwnPolicyExpenseChat || isPolicyAdmin(chatPolicy));
            if (!isChildOfAccessiblePolicyExpenseChat) {
                brickRoadStatus = CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR;
                actionBadge = CONST.REPORT.ACTION_BADGE.FIX;
                actionTargetReportActionID = reasonAndReportAction.reportAction?.reportActionID;
            }
        }
        // if report does not have error, check if it should show green dot
        if (brickRoadStatus !== CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR && requiresAttention) {
            brickRoadStatus = CONST.BRICK_ROAD_INDICATOR_STATUS.INFO;
            actionBadge = actionGreenBadge;
            actionTargetReportActionID = actionGreenTargetReportActionID;
        }

        const pendingDeleteMemberAccountIDs = getPendingDeleteMemberAccountIDs(reportReportMetadata?.pendingChatMembers);
        const cachedName = currentValue?.reports?.[report.reportID]?.reportName;
        const canReuseCachedName = cachedName !== undefined && reportKeysToRecompute.get(key) === false;

        reportAttributes[report.reportID] = {
            reportName: canReuseCachedName
                ? cachedName
                : computeReportName({
                      report,
                      reports,
                      policies,
                      transactions,
                      allReportNameValuePairs: reportNameValuePairs,
                      personalDetailsList: personalDetails,
                      reportActions,
                      currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                      currentUserLogin: session?.email ?? '',
                      translate,
                      dateFnsLocale,
                      allPolicyTags: policyTags,
                      conciergeReportID: conciergeReportID ?? undefined,
                      reportAttributes: currentValue?.reports,
                      reportTransactions: reportsTransactions ?? {},
                      isTrackIntentUser: isTrackIntentUserSelector(introSelected),
                      convertToDisplayString,
                      convertToDisplayStringWithoutCurrency,
                      getCurrencySymbol,
                      pendingDeleteMemberAccountIDs,
                      formatPhoneNumber,
                      rules,
                      accountIDToName,
                  }),
            rawReportName: isChatRoom(report) ? report.reportName : undefined,
            isEmpty: generateIsEmptyReport(report, isReportArchived),
            brickRoadStatus,
            requiresAttention,
            actionBadge,
            actionTargetReportActionID,
            reportErrors,
            oneTransactionThreadReportID,
            needsParentChatErrorPropagation,
        };
    }

    // Propagate errors from IOU reports to their parent chat reports.
    const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const currentUserEmail = session?.email ?? '';

    // Only the reports recomputed in this run can start or stop needing their error shown on the parent chat.
    let childReportIDsWithError = previousChildReportIDsWithError;
    if (!shouldUseIncrementalUpdates || !childReportIDsWithError) {
        childReportIDsWithError = new Set();
        for (const report of Object.values(reports)) {
            if (report && needsErrorOnParentChat(report, reportAttributes[report.reportID])) {
                childReportIDsWithError.add(report.reportID);
            }
        }
    } else {
        for (const key of getReportKeysToIterate()) {
            const reportID = key.replace(ONYXKEYS.COLLECTION.REPORT, '');
            if (needsErrorOnParentChat(reports[key], reportAttributes[reportID])) {
                childReportIDsWithError.add(reportID);
            } else {
                childReportIDsWithError.delete(reportID);
            }
        }
    }
    previousChildReportIDsWithError = childReportIDsWithError;

    const erroredChildReportIDsByChat = new Map<string, string[]>();
    for (const reportID of childReportIDsWithError) {
        const report = reports[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        if (!report?.chatReportID) {
            continue;
        }

        // When the child IOU's parent action in the chat is deleted (e.g. another user deleted the request
        // while an optimistic pay was queued offline), the chat has no actionable surface for the error.
        // Skip propagation so the parent DM row doesn't show a stale "Fix" for a request that no longer exists.
        const parentReportAction = getParentReportAction(report, reportActions);
        if (isDeletedAction(parentReportAction)) {
            continue;
        }

        const erroredChildReportIDs = erroredChildReportIDsByChat.get(report.chatReportID) ?? [];
        erroredChildReportIDs.push(report.reportID);
        erroredChildReportIDsByChat.set(report.chatReportID, erroredChildReportIDs);
    }

    // Every child of a chat is only needed when none of its errored children can be acted on, so they're collected on first use.
    // A settled report keeps its error across runs, so the list is kept too and updated with the reports changed in this run.
    let childReportIDsByChat = shouldUseIncrementalUpdates ? previousChildReportIDsByChat : undefined;
    let chatReportIDByChildReportID = shouldUseIncrementalUpdates ? previousChatReportIDByChildReportID : undefined;
    const setParentChat = (reportID: string, chatReportID: string | undefined) => {
        if (!childReportIDsByChat || !chatReportIDByChildReportID) {
            return;
        }
        const previousChatReportID = chatReportIDByChildReportID.get(reportID);
        if (previousChatReportID === chatReportID) {
            return;
        }
        if (previousChatReportID) {
            childReportIDsByChat.get(previousChatReportID)?.delete(reportID);
        }
        if (!chatReportID) {
            chatReportIDByChildReportID.delete(reportID);
            return;
        }
        chatReportIDByChildReportID.set(reportID, chatReportID);
        const childReportIDs = childReportIDsByChat.get(chatReportID) ?? new Set<string>();
        childReportIDs.add(reportID);
        childReportIDsByChat.set(chatReportID, childReportIDs);
    };
    for (const key of childReportIDsByChat ? getReportKeysToIterate() : []) {
        setParentChat(key.replace(ONYXKEYS.COLLECTION.REPORT, ''), getParentChatReportID(reports[key]));
    }
    const getChildReportIDs = (chatReportID: string) => {
        if (!childReportIDsByChat || !chatReportIDByChildReportID) {
            childReportIDsByChat = new Map();
            chatReportIDByChildReportID = new Map();
            for (const report of Object.values(reports)) {
                if (report?.reportID) {
                    setParentChat(report.reportID, getParentChatReportID(report));
                }
            }
        }
        return childReportIDsByChat.get(chatReportID);
    };

    // Apply the error status to the parent chat reports.
    for (const [chatReportID, erroredChildReportIDs] of erroredChildReportIDsByChat) {
        if (!reportAttributes[chatReportID]) {
            continue;
        }

        const chatAttributes = reportAttributes[chatReportID];
        let actionTargetReportActionID = chatAttributes.actionTargetReportActionID;
        const chatReportActions = reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`];

        actionTargetReportActionID =
            getOldestPreviewActionID(erroredChildReportIDs, reports, chatReportActions, isActionable) ??
            getOldestPreviewActionID(getChildReportIDs(chatReportID), reports, chatReportActions, (childReport) =>
                needsViolationFix(childReport, getLoginByAccountID(childReport?.ownerAccountID, personalDetails), policies, transactionViolations, currentUserAccountID, currentUserEmail),
            ) ??
            getOldestPreviewActionID(erroredChildReportIDs, reports, chatReportActions) ??
            actionTargetReportActionID;

        // Clone the entry before mutating — it may be a reference carried over from
        // currentValue.reports that wasn't recomputed in this incremental run.
        reportAttributes[chatReportID] = {
            ...chatAttributes,
            brickRoadStatus: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            actionBadge: CONST.REPORT.ACTION_BADGE.FIX,
            actionTargetReportActionID,
        };
        // A chat that is itself a child now has an error of its own to pass up on the next run.
        if (needsErrorOnParentChat(reports[`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`], reportAttributes[chatReportID])) {
            childReportIDsWithError.add(chatReportID);
        }
    }

    previousChildReportIDsByChat = childReportIDsByChat;
    previousChatReportIDByChildReportID = chatReportIDByChildReportID;

    const locale = preferredLocale ?? null;
    if (!currentValue?.reports || currentValue.locale !== locale) {
        return {reports: reportAttributes, locale};
    }

    // Most writes (a read receipt, a draft) leave every attribute as it was. Keeping the previous entry objects, and
    // the previous map when none changed, lets every consumer skip its comparison of the whole map.
    let hasChanges = Object.keys(currentValue.reports).length !== Object.keys(reportAttributes).length;
    for (const reportID of Object.keys(reportAttributes)) {
        const nextAttributes = reportAttributes[reportID];
        const previousAttributes = currentValue.reports[reportID];
        if (nextAttributes === previousAttributes) {
            continue;
        }
        if (previousAttributes && areReportAttributesEqual(previousAttributes, nextAttributes)) {
            reportAttributes[reportID] = previousAttributes;
        } else {
            hasChanges = true;
        }
    }
    if (!hasChanges) {
        return currentValue;
    }

    return {reports: reportAttributes, locale};
}

// On Onyx clear, drop the cross-compute baselines so the first post-clear pass is treated as a full
// change. Otherwise the rehydrated data is diffed against the stale pre-clear baseline, "nothing changed"
// is concluded, and names computed while data was empty stay blank.
function resetReportAttributesComputeState() {
    previousDisplayNames = {};
    previousPersonalDetails = undefined;
    previousAccountIDToName = undefined;
    previousAccountIDToNameSource = undefined;
    hasStartedFirstFlush = false;
    previousPolicies = undefined;
    previousReportsTransactions = undefined;
    previousFraudAlertReportIDs = undefined;
    previousCardList = undefined;
    previousChildReportIDsWithError = undefined;
    previousChildReportIDsByChat = undefined;
    previousChatReportIDByChildReportID = undefined;
}

export default computeReportAttributes;
export {getOldestPreviewActionID, hasPolicyRelevantFieldChanged, REPORT_ATTRIBUTES_DEPENDENCIES, resetReportAttributesComputeState};
export type {ReportAttributesComputeContext, ReportAttributesDependencyValues};
