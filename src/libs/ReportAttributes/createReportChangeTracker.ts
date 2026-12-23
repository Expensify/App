/**
 * Works out which reports a write touched, so a report attributes part recomputes only those. Each part keeps its own
 * tracker, because parts compute at different times and the tracker remembers the policies, display names and card
 * fraud alerts it saw last.
 */
import {hasKeyTriggeredCompute} from '@libs/actions/OnyxDerived/utils';
import {isBillPayHistoryActionType} from '@libs/BillPayReportActionUtils';
import {isPolicyFieldListEmpty} from '@libs/PolicyUtils';
import {getLinkedTransactionID, getOriginalMessage} from '@libs/ReportActionsUtils';
import {isActionOfType} from '@libs/ReportActionTypeGuards';
import {isTripRoom} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import type {OnyxKey} from '@src/ONYXKEYS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, PersonalDetails, PersonalDetailsList, Policy, Report, ReportActions, Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

type ReportChangeInputs = {
    triggeredKeys: Set<OnyxKey>;
    sourceValues: Partial<Record<OnyxKey, unknown>> | undefined;
    reports: OnyxCollection<Report>;
    reportActions?: OnyxCollection<ReportActions>;
    transactions?: OnyxCollection<Transaction>;
    policies?: OnyxCollection<Policy>;
    personalDetails?: OnyxEntry<PersonalDetailsList>;
    cardList?: OnyxEntry<CardList>;
    isTravelApprovalEnabled?: boolean;
};

type ReportChanges = {
    /** True when the change can affect any report, such as a display name baseline seen for the first time */
    shouldRecomputeAll: boolean;

    /** The report keys the change touched. The value says whether the report's name can have changed too */
    reportKeys: Map<string, boolean>;
};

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

// A short string built from the fields a report name can come from: displayName and firstName.
const displayNameSignature = (details: PersonalDetails | null): string => JSON.stringify([details?.displayName ?? '', details?.firstName ?? '']);

const snapshotDisplayNames = (personalDetails: PersonalDetailsList): Record<string, string> => {
    const snapshot: Record<string, string> = {};
    for (const key of Object.keys(personalDetails)) {
        snapshot[key] = displayNameSignature(personalDetails[key]);
    }
    return snapshot;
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

// A thread on a bill's or invoice's history is named after the vendor or receiver, who are stored on the parent report or its submission.
const isBillPayThreadReferencingAccountIDs = (
    report: Report,
    reports: OnyxCollection<Report>,
    reportActions: OnyxCollection<ReportActions> | undefined,
    accountIDs: Set<number>,
): boolean => {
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
        reportReferencesAccountIDs(parentReport, accountIDs) ||
        (parentReport.billSenderAccountID !== undefined && accountIDs.has(parentReport.billSenderAccountID)) ||
        (submittedTo !== undefined && accountIDs.has(submittedTo))
    );
};

function getCollectionUpdates<TValue>(sourceValues: ReportChangeInputs['sourceValues'], key: OnyxKey): OnyxCollection<TValue> | undefined {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the source values of a collection key hold that collection's changed members
    return sourceValues?.[key] as OnyxCollection<TValue> | undefined;
}

function createReportChangeTracker() {
    // The name-related fields we saw for each account last time, so we can spot which accounts changed.
    let previousDisplayNames: Record<string, string> = {};
    let previousPersonalDetails: OnyxEntry<PersonalDetailsList> | undefined;
    let previousPolicies: OnyxCollection<Policy>;
    let previousFraudAlertReportIDs: Set<string> | undefined;
    let previousCardList: OnyxEntry<CardList>;

    // Remembers the personal details we just used, so the next change can be compared against them.
    const commitDisplayNamesBaseline = (personalDetails: OnyxEntry<PersonalDetailsList>, snapshot: Record<string, string>) => {
        previousDisplayNames = snapshot;
        previousPersonalDetails = personalDetails;
    };

    // Works out which accounts had a name change since last time. Returns the set of those accountIDs, null when
    // nothing changed, or 'all' when there's no previous data to compare against yet.
    const getDisplayNameChanges = (personalDetails: OnyxEntry<PersonalDetailsList>): Set<number> | 'all' | null => {
        if (!personalDetails || previousPersonalDetails === personalDetails) {
            return null;
        }

        const hadBaseline = Object.keys(previousDisplayNames).length > 0;
        const nextSnapshot: Record<string, string> = {};
        const changedAccountIDs = new Set<number>();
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
            return Object.keys(nextSnapshot).length > 0 ? 'all' : null;
        }
        return changedAccountIDs.size > 0 ? changedAccountIDs : null;
    };

    /** Returns a function that puts the baselines back as they are now, so a compute that throws can be retried from them */
    function saveBaselines() {
        const saved = {previousDisplayNames, previousPersonalDetails, previousPolicies, previousFraudAlertReportIDs, previousCardList};
        return () => {
            ({previousDisplayNames, previousPersonalDetails, previousPolicies, previousFraudAlertReportIDs, previousCardList} = saved);
        };
    }

    function reset() {
        previousDisplayNames = {};
        previousPersonalDetails = undefined;
        previousPolicies = undefined;
        previousFraudAlertReportIDs = undefined;
        previousCardList = undefined;
    }

    /**
     * Records the baselines on a full compute, when every report is computed anyway, so the next change can be
     * narrowed to the reports it affects.
     */
    function seedBaselines({personalDetails, policies, cardList}: Pick<ReportChangeInputs, 'personalDetails' | 'policies' | 'cardList'>) {
        if (personalDetails) {
            commitDisplayNamesBaseline(personalDetails, snapshotDisplayNames(personalDetails));
        }
        previousPolicies = policies;
        if (cardList !== undefined) {
            previousCardList = cardList;
            previousFraudAlertReportIDs = getFraudAlertReportIDs(cardList);
        }
    }

    function getFraudAlertReportIDs(cardList: OnyxEntry<CardList>) {
        const fraudAlertReportIDs = new Set<string>();
        for (const card of Object.values(cardList ?? {})) {
            const reportID = card?.nameValuePairs?.possibleFraud?.fraudAlertReportID;
            if (reportID) {
                fraudAlertReportIDs.add(String(reportID));
            }
        }
        return fraudAlertReportIDs;
    }

    function getChanges({
        triggeredKeys,
        sourceValues,
        reports,
        reportActions,
        transactions,
        policies,
        personalDetails,
        cardList,
        isTravelApprovalEnabled,
    }: ReportChangeInputs): ReportChanges {
        // The boolean tracks whether the report's name needs recomputing too.
        const reportKeys = new Map<string, boolean>();
        const changes = {shouldRecomputeAll: false, reportKeys};
        if (!reports) {
            return changes;
        }

        // eslint-disable-next-line rulesdir/no-direct-personal-details-list -- checks whether the names part's personal details dependency changed
        if (hasKeyTriggeredCompute(ONYXKEYS.PERSONAL_DETAILS_LIST, triggeredKeys)) {
            const displayNameChanges = getDisplayNameChanges(personalDetails);
            if (displayNameChanges === 'all') {
                changes.shouldRecomputeAll = true;
                return changes;
            }
            // A display name change only affects the reports that reference the account.
            if (displayNameChanges) {
                for (const reportKey of Object.keys(reports)) {
                    const report = reports[reportKey];
                    if (report && (reportReferencesAccountIDs(report, displayNameChanges) || isBillPayThreadReferencingAccountIDs(report, reports, reportActions, displayNameChanges))) {
                        reportKeys.set(reportKey, true);
                    }
                }
            }
        }

        const reportActionsUpdates = getCollectionUpdates<ReportActions>(sourceValues, ONYXKEYS.COLLECTION.REPORT_ACTIONS) ?? {};
        for (const collectionKey of [ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.COLLECTION.REPORT_METADATA, ONYXKEYS.COLLECTION.REPORT_ACTIONS, ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS]) {
            for (const key of Object.keys(getCollectionUpdates(sourceValues, collectionKey) ?? {})) {
                reportKeys.set(getReportKey(key), true);
            }
        }
        for (const actions of Object.values(reportActionsUpdates)) {
            for (const reportAction of Object.values(actions ?? {})) {
                if (reportAction?.childReportID) {
                    reportKeys.set(`${ONYXKEYS.COLLECTION.REPORT}${reportAction.childReportID}`, true);
                }
            }
        }

        // A thread on a bill's or linked invoice's history is named after it, so it follows the parent report and its bill link.
        // The bill link can arrive or go away, so any invoice name-value pair change counts.
        const reportUpdates = getCollectionUpdates(sourceValues, ONYXKEYS.COLLECTION.REPORT) ?? {};
        const reportNameValuePairsUpdates = getCollectionUpdates(sourceValues, ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS) ?? {};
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
                        reportKeys.set(`${ONYXKEYS.COLLECTION.REPORT}${reportAction.childReportID}`, true);
                    }
                }
            }
        }

        if (hasKeyTriggeredCompute(ONYXKEYS.COLLECTION.POLICY, triggeredKeys)) {
            addPolicyChanges(reportKeys, getCollectionUpdates<Policy>(sourceValues, ONYXKEYS.COLLECTION.POLICY), reports, policies);
            previousPolicies = policies;
        }

        // A card's live fraud decides the fraud alert green dot on the report its fraudAlertReportID points at.
        // Clearing possibleFraud drops that ID from the card, so the previous IDs are needed to refresh the report.
        const cardChangedReportKeys: string[] = [];
        if (hasKeyTriggeredCompute(ONYXKEYS.CARD_LIST, triggeredKeys) && previousCardList !== cardList) {
            const fraudAlertReportIDs = getFraudAlertReportIDs(cardList);
            for (const reportID of new Set([...(previousFraudAlertReportIDs ?? []), ...fraudAlertReportIDs])) {
                cardChangedReportKeys.push(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            }
            previousFraudAlertReportIDs = fraudAlertReportIDs;
            previousCardList = cardList;
        }

        // Collect parents before adding card reports because a card-only change doesn't affect the parent chat.
        const parentChatReportKeys = new Set<string>();
        for (const reportKey of reportKeys.keys()) {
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
            if (!reportKeys.has(reportKey)) {
                reportKeys.set(reportKey, false);
            }
        }
        // Queue parents after card reports so a chat already queued for a fraud alert can still reuse its name.
        for (const reportKey of parentChatReportKeys) {
            if (!reportKeys.has(reportKey)) {
                reportKeys.set(reportKey, true);
            }
        }

        addTransactionChanges(reportKeys, sourceValues, reports, reportActions, transactions);

        const policyTagsUpdates = getCollectionUpdates(sourceValues, ONYXKEYS.COLLECTION.POLICY_TAGS);
        if (policyTagsUpdates) {
            const changedPolicyIDs = new Set(Object.keys(policyTagsUpdates).map((key) => key.replace(ONYXKEYS.COLLECTION.POLICY_TAGS, '')));
            for (const report of Object.values(reports)) {
                if (!report?.policyID || !changedPolicyIDs.has(report.policyID)) {
                    continue;
                }
                // Policy tags feed thread names.
                reportKeys.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, true);
            }
        }

        return changes;
    }

    // Only recompute reports whose relevant policy fields actually changed
    function addPolicyChanges(
        reportKeys: Map<string, boolean>,
        policyUpdates: OnyxCollection<Policy> | undefined,
        reports: NonNullable<OnyxCollection<Report>>,
        policies: OnyxCollection<Policy>,
    ) {
        const changedPolicyIDs = new Set<string>();
        const nameChangedPolicyIDs = new Set<string>();
        const threadNameChangedPolicyIDs = new Set<string>();
        const emptyNameChangedPolicyIDs = new Set<string>();
        for (const key of Object.keys(policyUpdates ?? {})) {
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
        if (changedPolicyIDs.size === 0) {
            return;
        }
        for (const reportKey of Object.keys(reports)) {
            const report = reports[reportKey];
            if (!report) {
                continue;
            }
            // An invoice follows its receiver workspace. The invoice room carries the receiver on itself; a child
            // invoice report doesn't, so we read it from its parent room (chatReportID), the same place
            // computeReportName looks for the invoice name.
            const ownReceiverPolicyID = report.invoiceReceiver && 'policyID' in report.invoiceReceiver ? report.invoiceReceiver.policyID : undefined;
            const room = report.chatReportID ? reports[`${ONYXKEYS.COLLECTION.REPORT}${report.chatReportID}`] : undefined;
            const roomReceiverPolicyID = room?.invoiceReceiver && 'policyID' in room.invoiceReceiver ? room.invoiceReceiver.policyID : undefined;
            const receiverPolicyChanged = (!!ownReceiverPolicyID && changedPolicyIDs.has(ownReceiverPolicyID)) || (!!roomReceiverPolicyID && changedPolicyIDs.has(roomReceiverPolicyID));

            // The report's own policy, the sender workspace for an invoice.
            if (report.policyID && changedPolicyIDs.has(report.policyID)) {
                const isThreadNameAffected = threadNameChangedPolicyIDs.has(report.policyID) && !!report.parentReportActionID;
                const isEmptyNameAffected =
                    emptyNameChangedPolicyIDs.has(report.policyID) && !report.reportName && (report.type === CONST.REPORT.TYPE.EXPENSE || report.type === CONST.REPORT.TYPE.IOU);
                const needsNameRecompute = nameChangedPolicyIDs.has(report.policyID) || receiverPolicyChanged || isThreadNameAffected || isEmptyNameAffected;
                if (needsNameRecompute || !reportKeys.has(reportKey)) {
                    reportKeys.set(reportKey, needsNameRecompute || !!reportKeys.get(reportKey));
                }
                continue;
            }
            if (receiverPolicyChanged) {
                reportKeys.set(reportKey, true);
            }
        }
    }

    return {getChanges, saveBaselines, seedBaselines, reset};
}

function addTransactionChanges(
    reportKeys: Map<string, boolean>,
    sourceValues: ReportChangeInputs['sourceValues'],
    reports: NonNullable<OnyxCollection<Report>>,
    reportActions: OnyxCollection<ReportActions> | undefined,
    transactions: OnyxCollection<Transaction> | undefined,
) {
    const transactionsUpdates = getCollectionUpdates<Transaction>(sourceValues, ONYXKEYS.COLLECTION.TRANSACTION);
    const transactionViolationsUpdates = getCollectionUpdates(sourceValues, ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    if (!transactionsUpdates && !transactionViolationsUpdates) {
        return;
    }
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
                const parentReportAction = reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`]?.[report.parentReportActionID];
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

    // A transaction change (e.g. a card expense going from pending to posted) can flip whether its expense report
    // requires attention, but the to-do/GBR render on the parent workspace chat. Enqueue those parent chats too.
    const transactionParentChatKeys = new Set<string>();
    for (const reportKey of transactionReportKeys) {
        // Transactions can also change thread and expense report names.
        reportKeys.set(reportKey, true);
        const chatReportID = reports[reportKey]?.chatReportID;
        if (chatReportID) {
            transactionParentChatKeys.add(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`);
        }
    }
    for (const reportKey of transactionParentChatKeys) {
        reportKeys.set(reportKey, true);
    }
}

export default createReportChangeTracker;
export {hasPolicyRelevantFieldChanged};
export type {ReportChanges, ReportChangeInputs};
