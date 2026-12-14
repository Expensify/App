import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import computeReportName from '@libs/computeReportName';
import {convertToFrontendAmountAsInteger, sanitizeCurrencyCode} from '@libs/CurrencyUtils';
import {getCachedEnvironment} from '@libs/Environment/getEnvironment';
import {formatPhoneNumberWithCountryCode} from '@libs/LocalePhoneNumber';
import {translate as translateForLocale} from '@libs/Localize';
import {getIsOffline} from '@libs/NetworkState';
import {format, formatToParts} from '@libs/NumberFormatUtils';
import Permissions from '@libs/Permissions';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {isPolicyFieldListEmpty} from '@libs/PolicyUtils';
import {getLinkedTransactionID, getOriginalMessage, isActionableCardFraudAlert, isDeletedAction, isReportPreviewAction} from '@libs/ReportActionsUtils';
import {
    generateIsEmptyReport,
    generateReportAttributes,
    hasViolations,
    hasVisibleReportFieldViolations,
    isArchivedReport,
    isChatRoom,
    isOpenReport,
    isPolicyAdmin,
    isPolicyExpenseChat,
    isProcessingReport,
    isSupportTicket,
    isTripRoom,
    getPendingDeleteMemberAccountIDs,
    isValidReport,
} from '@libs/ReportUtils';
import SidebarUtils from '@libs/SidebarUtils';
import {buildTransactionsByReportID} from '@libs/TodosUtils';

import createOnyxDerivedValueConfig from '@userActions/OnyxDerived/createOnyxDerivedValueConfig';
import {hasKeyTriggeredCompute} from '@userActions/OnyxDerived/utils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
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

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';

// The name-related fields we saw for each account last time, so we can spot which accounts changed.
let previousDisplayNames: Record<string, string> = {};
let previousPersonalDetails: OnyxEntry<PersonalDetailsList> | undefined;
let hasStartedFirstFlush = false;
let previousPolicies: OnyxCollection<Policy>;
let previousReportsTransactions: Record<string, Transaction[]> | undefined;
let previousFraudAlertReportIDs: Set<string> | undefined;
let previousCardList: OnyxEntry<CardList>;
let previousChildReportIDsWithError: Set<string> | undefined;
let previousChildReportIDsByChat: Map<string, Set<string>> | undefined;
let previousChatReportIDByChildReportID: Map<string, string> | undefined;

const RECOMPUTE_ALL = 'all' as const;

const prepareReportKeys = (keys: string[]) => {
    return [
        ...new Set(
            keys.map((key) =>
                key
                    .replace(ONYXKEYS.COLLECTION.REPORT_METADATA, ONYXKEYS.COLLECTION.REPORT)
                    .replace(ONYXKEYS.COLLECTION.REPORT_ACTIONS, ONYXKEYS.COLLECTION.REPORT)
                    .replace(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, ONYXKEYS.COLLECTION.REPORT),
            ),
        ),
    ];
};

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

// A short string built from the fields a report name can come from: displayName and firstName.
const displayNameSignature = (details: PersonalDetails | null): string => JSON.stringify([details?.displayName ?? '', details?.firstName ?? '']);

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

// True when the report's name could depend on one of these accounts. We look at the accounts stored on the report itself.
const reportReferencesAccountIDs = (report: Report, accountIDs: Set<number>): boolean => {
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
    return false;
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

/**
 * This derived value is used to get the report attributes for the report.
 */
export default createOnyxDerivedValueConfig({
    key: ONYXKEYS.DERIVED.REPORT_ATTRIBUTES,
    dependencies: [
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
    ],
    compute: (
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
        ],
        {currentValue, sourceValues, triggeredKeys},
    ) => {
        // Read the in-memory offline state directly. Going offline doesn't trigger a recompute.
        const isOffline = getIsOffline();
        const dateFnsLocale = IntlStore.getDateFnsLocale(preferredLocale);
        const translate: LocalizedTranslate = (path, ...parameters) => translateForLocale(preferredLocale, path, ...parameters);
        const formatPhoneNumber: LocaleContextProps['formatPhoneNumber'] = (phoneNumber) => formatPhoneNumberWithCountryCode(phoneNumber, countryCodeByIP ?? CONST.DEFAULT_COUNTRY_CODE);
        // Non-React computation: there is no component to inject the currency formatters from CurrencyListContextProvider,
        // so mirror the provider's implementations here using the CURRENCY_LIST dependency and the preferred locale.
        const getCurrencyDecimals = (currencyCode: string): number => currencyList?.[currencyCode]?.decimals ?? CONST.DEFAULT_CURRENCY_DECIMALS;
        const getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'] = (currencyCode) => currencyList?.[currencyCode]?.symbol;
        const convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'] = (amountInCents, currencyCode) => {
            const sanitizedCurrency = sanitizeCurrencyCode(currencyCode);
            const decimals = getCurrencyDecimals(sanitizedCurrency);
            const convertedAmount = convertToFrontendAmountAsInteger(amountInCents ?? 0, decimals);
            return format(preferredLocale, convertedAmount, {
                style: 'currency',
                currency: sanitizedCurrency,

                // We are forcing the number of decimals because we override the default number of decimals in the backend for some currencies
                // See: https://github.com/Expensify/PHP-Libs/pull/834
                minimumFractionDigits: decimals,
                // For currencies that have decimal places > 2, floor to 2 instead as we don't support more than 2 decimal places.
                maximumFractionDigits: 2,
            });
        };
        const convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'] = (amountInCents, currencyCode = CONST.CURRENCY.USD) => {
            const sanitizedCurrency = sanitizeCurrencyCode(currencyCode);
            const decimals = getCurrencyDecimals(sanitizedCurrency);
            const convertedAmount = convertToFrontendAmountAsInteger(amountInCents, decimals);
            return formatToParts(preferredLocale, convertedAmount, {
                style: 'currency',
                currency: sanitizedCurrency,
                minimumFractionDigits: decimals,
                maximumFractionDigits: 2,
            })
                .filter((x) => x.type !== 'currency')
                .filter((x) => x.type !== 'literal' || x.value.trim().length !== 0)
                .map((x) => x.value)
                .join('');
        };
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
        // We compare preferredLocale against currentValue?.locale so that the first locale load on startup
        // (where both equal the same persisted value) does not trigger an unnecessary full recompute.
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

        const policyChangedReportKeys: string[] = [];
        // Reports whose policy change touched only fields that don't feed the report name (type, approvalMode,
        // role, etc.) — their name can't have changed, so they skip computeReportName and reuse the cached one.
        const nameSkipPolicyReportKeys: string[] = [];
        if (hasKeyTriggeredCompute(ONYXKEYS.COLLECTION.POLICY, triggeredKeys)) {
            if (!needsFullRecompute) {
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
                    // They must not disqualify the whole policy — mass flushes (e.g. the first OpenSearchPage
                    // delivers `fieldList` for every policy) would recompute every name again. The report loop
                    // below drops the skip only for the shapes that read them.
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
                    for (const reportKey of Object.keys(reports ?? {})) {
                        const report = reports?.[reportKey];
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
                            policyChangedReportKeys.push(reportKey);
                            // Reuse the cached name only when nothing the report's name reads has changed:
                            // receiver policy (invoices), `approvalMode`/`role` (threads), `fieldList`
                            // emptiness (empty-named money-request reports).
                            const isThreadNameAffected = threadNameChangedPolicyIDs.has(report.policyID) && !!report.parentReportActionID;
                            const isEmptyNameAffected =
                                emptyNameChangedPolicyIDs.has(report.policyID) && !report.reportName && (report.type === CONST.REPORT.TYPE.EXPENSE || report.type === CONST.REPORT.TYPE.IOU);
                            if (!nameChangedPolicyIDs.has(report.policyID) && !receiverPolicyChanged && !isThreadNameAffected && !isEmptyNameAffected) {
                                nameSkipPolicyReportKeys.push(reportKey);
                            }
                            continue;
                        }
                        if (receiverPolicyChanged) {
                            policyChangedReportKeys.push(reportKey);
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
        if (isFirstCompute) {
            // REPORT_ATTRIBUTES is persisted, so a stored fraud alert dot may come from older code or from before the fraud
            // was cleared, with no card pointing at its report anymore. A fraud alert dot stores the alert as its target action.
            previousFraudAlertReportIDs = new Set(
                Object.entries(currentValue?.reports ?? {})
                    .filter(
                        ([reportID, {requiresAttention, actionTargetReportActionID}]) =>
                            requiresAttention &&
                            !!actionTargetReportActionID &&
                            isActionableCardFraudAlert(reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]?.[actionTargetReportActionID]),
                    )
                    .map(([reportID]) => reportID),
            );
        }

        if (isFirstCompute || previousCardList !== cardList) {
            const fraudAlertReportIDs = new Set(
                Object.values(cardList ?? {}).flatMap((card) => {
                    const id = card?.nameValuePairs?.possibleFraud?.fraudAlertReportID;
                    return id ? [String(id)] : [];
                }),
            );
            for (const reportID of new Set([...(previousFraudAlertReportIDs ?? []), ...fraudAlertReportIDs])) {
                cardChangedReportKeys.push(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            }
            previousFraudAlertReportIDs = fraudAlertReportIDs;
            previousCardList = cardList;
        }

        // Use incremental updates when currentValue is already populated and no full recompute is required.
        // If currentValue has no reports (fresh install or cleared storage), fall back to a full scan.
        const useIncrementalUpdates = !!currentValue?.reports && Object.keys(currentValue.reports).length > 0 && !needsFullRecompute;

        // if we already computed the report attributes and there is no new reports data, return the current value
        if ((useIncrementalUpdates && !sourceValues && cardChangedReportKeys.length === 0 && !(displayNameChanges instanceof Set)) || !reports) {
            return currentValue ?? {reports: {}, locale: null};
        }

        const reportUpdates = sourceValues?.[ONYXKEYS.COLLECTION.REPORT] ?? {};
        const reportMetadataUpdates = sourceValues?.[ONYXKEYS.COLLECTION.REPORT_METADATA] ?? {};
        const reportActionsUpdates = sourceValues?.[ONYXKEYS.COLLECTION.REPORT_ACTIONS] ?? {};
        const reportNameValuePairsUpdates = sourceValues?.[ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS] ?? {};
        const transactionsUpdates = sourceValues?.[ONYXKEYS.COLLECTION.TRANSACTION];
        const transactionViolationsUpdates = sourceValues?.[ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS];
        const policyTagsUpdates = sourceValues?.[ONYXKEYS.COLLECTION.POLICY_TAGS];

        let dataToIterate = useIncrementalUpdates ? [] : Object.keys(reports);
        // check if there are any report-related updates

        const reportUpdatesRelatedToReportActions = new Set<string>();

        for (const actions of Object.values(reportActionsUpdates)) {
            if (!actions) {
                continue;
            }

            for (const reportAction of Object.values(actions)) {
                if (reportAction?.childReportID) {
                    reportUpdatesRelatedToReportActions.add(`${ONYXKEYS.COLLECTION.REPORT}${reportAction.childReportID}`);
                }
            }
        }

        // When only some accounts changed their name, refresh just the reports that use those accounts
        // Skipped when we're already refreshing everything (first load or a
        // locale change); in that case useIncrementalUpdates is false and the full scan below handles it.
        const personalDetailsChangedReportKeys: string[] = [];
        if (displayNameChanges instanceof Set && useIncrementalUpdates) {
            for (const reportKey of Object.keys(reports)) {
                const report = reports[reportKey];
                if (report && reportReferencesAccountIDs(report, displayNameChanges)) {
                    personalDetailsChangedReportKeys.push(reportKey);
                }
            }
        }

        // Sources that can move a report's name. A report pulled in purely by a name-irrelevant policy change is
        // absent here, so it keeps its cached name and skips the expensive computeReportName.
        const nonPolicyUpdates = [
            ...Object.keys(reportUpdates),
            ...Object.keys(reportMetadataUpdates),
            ...Object.keys(reportActionsUpdates),
            ...Object.keys(reportNameValuePairsUpdates),
            ...Array.from(reportUpdatesRelatedToReportActions),
            ...personalDetailsChangedReportKeys,
        ];

        const nameAndParentUpdates = [...nonPolicyUpdates, ...policyChangedReportKeys];
        const updates = [...nameAndParentUpdates, ...cardChangedReportKeys];

        // Keys that reuse their cached name. Starts as the name-irrelevant policy and card reports; every other change
        // source (report/action/nvp/personal-details updates here, transactions and policy tags below) deletes
        // its keys, so a report skips computeReportName only when a name-irrelevant change is its sole
        // reason to be here. Parent-chat enqueues don't delete: a child update never feeds the parent chat's own name.
        const nameRelevantPolicyReportKeys = new Set(policyChangedReportKeys);
        for (const key of nameSkipPolicyReportKeys) {
            nameRelevantPolicyReportKeys.delete(key);
        }
        const nameSkipKeys = new Set(
            prepareReportKeys([...nameSkipPolicyReportKeys, ...(useIncrementalUpdates ? cardChangedReportKeys.filter((key) => !nameRelevantPolicyReportKeys.has(key)) : [])]),
        );
        for (const key of prepareReportKeys(nonPolicyUpdates)) {
            nameSkipKeys.delete(key);
        }

        if (useIncrementalUpdates) {
            // if there are report-related updates, iterate over the updates
            if (updates.length > 0 || !!transactionsUpdates || !!transactionViolationsUpdates || !!policyTagsUpdates) {
                dataToIterate = [];
                if (updates.length > 0) {
                    dataToIterate = prepareReportKeys(updates);

                    // When an IOU report changes, we need to re-evaluate its parent chat report as well.
                    // A card's fraud alert dot only affects the report holding the alert, so card changes don't enqueue parents.
                    const parentChatReportIDsToUpdate = new Set<string>();
                    for (const reportKey of prepareReportKeys(nameAndParentUpdates)) {
                        const report = reports[reportKey];
                        if (report?.chatReportID && report.reportID !== report.chatReportID) {
                            parentChatReportIDsToUpdate.add(`${ONYXKEYS.COLLECTION.REPORT}${report.chatReportID}`);
                        }
                        // A trip room has no chatReportID, its trip preview sits in the workspace chat it points to as its parent
                        if (isTravelApprovalEnabled && isTripRoom(report) && report?.parentReportID) {
                            parentChatReportIDsToUpdate.add(`${ONYXKEYS.COLLECTION.REPORT}${report.parentReportID}`);
                        }
                    }
                    if (parentChatReportIDsToUpdate.size > 0) {
                        dataToIterate.push(...Array.from(parentChatReportIDsToUpdate));
                    }
                }
                if (!!transactionsUpdates || !!transactionViolationsUpdates) {
                    let transactionReportIDs: string[] = [];
                    if (transactionsUpdates) {
                        transactionReportIDs = Object.values(transactionsUpdates).map((transaction) => `${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`);

                        const updatedTransactionIDs = new Set(Object.keys(transactionsUpdates).map((key) => key.replace(ONYXKEYS.COLLECTION.TRANSACTION, '')));
                        if (updatedTransactionIDs.size > 0) {
                            for (const report of Object.values(reports)) {
                                if (!report?.reportID || !report.parentReportID || !report.parentReportActionID) {
                                    continue;
                                }

                                const parentReportAction = reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`]?.[report.parentReportActionID];
                                const linkedTransactionID = getLinkedTransactionID(parentReportAction);
                                if (linkedTransactionID && updatedTransactionIDs.has(linkedTransactionID)) {
                                    transactionReportIDs.push(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`);
                                }
                            }
                        }
                    }
                    // Also handle transaction violations updates by extracting transaction IDs and finding their reports
                    if (transactionViolationsUpdates) {
                        const violationTransactionIDs = Object.keys(transactionViolationsUpdates).map((key) => key.replace(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, ''));
                        const violationReportIDs = violationTransactionIDs
                            .map((transactionID) => transactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]?.reportID)
                            .filter(Boolean)
                            .map((reportID) => `${ONYXKEYS.COLLECTION.REPORT}${reportID}`);

                        // Also include chat reports for expense reports that have violations
                        const chatReportIDs = violationReportIDs
                            .map((reportKey) => reports?.[reportKey]?.chatReportID)
                            .filter(Boolean)
                            .map((chatReportID) => `${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`);

                        transactionReportIDs = [...transactionReportIDs, ...violationReportIDs, ...chatReportIDs];
                    }

                    // A transaction change (e.g. a card expense going from pending to posted) can flip whether its
                    // expense report requires attention, but the to-do/GBR render on the parent workspace chat.
                    // Enqueue those parent chats too so their attributes don't stay stale after the transaction updates.
                    const transactionParentChatReportIDs = transactionReportIDs
                        .map((reportKey) => reports?.[reportKey]?.chatReportID)
                        .filter(Boolean)
                        .map((chatReportID) => `${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`);

                    // Transactions feed thread/expense report names, so these keys must not skip the name recompute.
                    const transactionReportKeys = prepareReportKeys([...transactionReportIDs, ...transactionParentChatReportIDs]);
                    dataToIterate.push(...transactionReportKeys);
                    for (const key of transactionReportKeys) {
                        nameSkipKeys.delete(key);
                    }
                }
                if (policyTagsUpdates) {
                    const changedPolicyIDs = new Set(Object.keys(policyTagsUpdates).map((key) => key.replace(ONYXKEYS.COLLECTION.POLICY_TAGS, '')));
                    const affectedReportKeys: string[] = [];
                    for (const report of Object.values(reports)) {
                        if (!report?.policyID || !changedPolicyIDs.has(report.policyID)) {
                            continue;
                        }
                        affectedReportKeys.push(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`);
                    }
                    // Policy tags feed thread names (computeReportName reads allPolicyTags), so no name skip here.
                    const policyTagsReportKeys = prepareReportKeys(affectedReportKeys);
                    dataToIterate.push(...policyTagsReportKeys);
                    for (const key of policyTagsReportKeys) {
                        nameSkipKeys.delete(key);
                    }
                }
            } else {
                // No updates to process, return current value to prevent unnecessary computation
                return currentValue ?? {reports: {}, locale: null};
            }
        }
        // Only regroup transactions by reportID when the TRANSACTION collection itself changed - this rebuild
        // otherwise re-runs over every transaction on every recompute (e.g. a REPORT_ACTIONS-only update),
        // even though the grouping it produces couldn't have changed. `!sourceValues` also forces a rebuild:
        // it signals a full recompute (e.g. Onyx.clear() on logout), and without it this cache would keep
        // serving the previous session's stale transaction groupings until a TRANSACTION update happened to fire.
        if (!previousReportsTransactions || !sourceValues || hasKeyTriggeredCompute(ONYXKEYS.COLLECTION.TRANSACTION, triggeredKeys)) {
            previousReportsTransactions = buildTransactionsByReportID(transactions);
        }
        const reportsTransactions = previousReportsTransactions;

        const reportAttributes = dataToIterate.reduce<ReportAttributesDerivedValue['reports']>(
            (acc, key) => {
                // source value sends partial data, so we need an entire report object to do computations
                const report = reports[key];

                if (!report || !isValidReport(report)) {
                    const reportID = key.replace(ONYXKEYS.COLLECTION.REPORT, '');
                    if (acc[reportID]) {
                        delete acc[reportID];
                    }
                    return acc;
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
                // Skip computeReportName when the name can't have changed (see nameSkipKeys).
                const cachedName = currentValue?.reports?.[report.reportID]?.reportName;
                const canReuseCachedName = cachedName !== undefined && nameSkipKeys.has(key);

                acc[report.reportID] = {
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

                return acc;
            },
            currentValue?.reports ? {...currentValue.reports} : {},
        );

        // Propagate errors from IOU reports to their parent chat reports.
        const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
        const currentUserEmail = session?.email ?? '';

        // Only the reports recomputed in this run can start or stop needing their error shown on the parent chat.
        let childReportIDsWithError = previousChildReportIDsWithError;
        if (!useIncrementalUpdates || !childReportIDsWithError) {
            childReportIDsWithError = new Set();
            for (const report of Object.values(reports)) {
                if (report && needsErrorOnParentChat(report, reportAttributes[report.reportID])) {
                    childReportIDsWithError.add(report.reportID);
                }
            }
        } else {
            for (const key of dataToIterate) {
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
            const parentReportAction = report.parentReportActionID
                ? reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`]?.[report.parentReportActionID]
                : undefined;
            if (isDeletedAction(parentReportAction)) {
                continue;
            }

            const erroredChildReportIDs = erroredChildReportIDsByChat.get(report.chatReportID) ?? [];
            erroredChildReportIDs.push(report.reportID);
            erroredChildReportIDsByChat.set(report.chatReportID, erroredChildReportIDs);
        }

        // Every child of a chat is only needed when none of its errored children can be acted on, so they're collected on first use.
        // A settled report keeps its error across runs, so the list is kept too and updated with the reports changed in this run.
        let childReportIDsByChat = useIncrementalUpdates ? previousChildReportIDsByChat : undefined;
        let chatReportIDByChildReportID = useIncrementalUpdates ? previousChatReportIDByChildReportID : undefined;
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
        for (const key of childReportIDsByChat ? dataToIterate : []) {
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
                    needsViolationFix(
                        childReport,
                        getLoginByAccountID(childReport?.ownerAccountID, personalDetails),
                        policies,
                        transactionViolations,
                        currentUserAccountID,
                        currentUserEmail,
                    ),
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

        return {
            reports: reportAttributes,
            locale: preferredLocale ?? null,
        };
    },
    // On Onyx clear, drop the cross-compute baselines so the first post-clear pass is treated as a full
    // change (see the engine's resetForClear). Otherwise the rehydrated data is diffed against the stale
    // pre-clear baseline, "nothing changed" is concluded, and names computed while data was empty stay blank.
    onReset: () => {
        previousDisplayNames = {};
        previousPersonalDetails = undefined;
        hasStartedFirstFlush = false;
        previousPolicies = undefined;
        previousFraudAlertReportIDs = undefined;
        previousCardList = undefined;
        previousChildReportIDsWithError = undefined;
        previousChildReportIDsByChat = undefined;
        previousChatReportIDByChildReportID = undefined;
    },
});

export {hasPolicyRelevantFieldChanged, getOldestPreviewActionID};
