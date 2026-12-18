import type {SearchQueryJSON} from '@components/Search/types';

import useCardFeedErrors from '@hooks/useCardFeedErrors';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';
import useShowSearchSnapshots from '@hooks/useShowSearchSnapshots';
import useTabFocusedRefresh from '@hooks/useTabFocusedRefresh';

import {search} from '@libs/actions/Search';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getCardOrFeedCurrency, getDisplayableExpensifyCards, getDisplayableThirdPartyCards, isPersonalCard, lastFourNumbersFromCardName} from '@libs/CardUtils';
import {arePaymentsEnabled, isPaidGroupPolicy} from '@libs/PolicyUtils';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {getSnapshotFooterTotal, isGroupEntry} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Card, ExpensifyCardSettings, Policy, Report} from '@src/types/onyx';
import type {CardFeedWithNumber} from '@src/types/onyx/CardFeeds';
import type {AnyRequest} from '@src/types/onyx/Request';
import type SearchResults from '@src/types/onyx/SearchResults';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {useState} from 'react';

import {YOUR_SPEND_CARD_KIND, YOUR_SPEND_ROW_STATE} from './const';
import {buildAwaitingApprovalQuery, buildCardGroupQuery, buildRecentCardTransactionsQuery, buildRepaidLast30DaysQuery} from './queries';

type YourSpendRowState = ValueOf<typeof YOUR_SPEND_ROW_STATE>;
type YourSpendCardKind = ValueOf<typeof YOUR_SPEND_CARD_KIND>;

type GetYourSpendRowStateParams = {
    isApplicable: boolean;
    isOffline: boolean;
    searchResults: OnyxEntry<SearchResults>;
};

type YourSpendCardRow = {
    cardID: number;
    lastFour: string;
    query: string;
    total: number | undefined;
    currency: string | undefined;

    // Fraction (0 to 1) of the card's unapproved expense limit. `undefined` when no
    // limit is configured or for third-party rows. Suppresses the limit indicator.
    spentFraction: number | undefined;

    // Unspent part of the Expensify Card's limit, never below 0. Set whenever `spentFraction` is.
    remainingLimit: number | undefined;

    // The card's own currency, which the limit is in. The spend `currency` above comes from the search group instead.
    limitCurrency: string;

    kind: YourSpendCardKind;
    bank: CardFeedWithNumber;

    // Set for employer-feed third-party cards. `undefined` for personal Plaid cards.
    fundID: string | undefined;

    // `isPersonalCard` semantics (no `fundID`, `fundID === '0'`, or CSV bank). Personal
    // cards render the bare bank artwork. Employer-feed cards key the icon by `feed|domainID`.
    isPersonal: boolean;

    // Personal third-party cards the member pays off themselves. They render under "Reimbursements" and count only reimbursable spend.
    isReimbursement: boolean;
};

type TaggedCard = {card: Card; kind: YourSpendCardKind; isReimbursement: boolean};

type YourSpendApplicability = {
    isApprovalApplicable: boolean;
    isPaymentApplicable: boolean;
    // IDs of the user's Team/Corporate workspaces. Used to scope the
    // "Awaiting approval" query so IOU and personal expenses don't count.
    paidGroupPolicyIDs: string[];
};

function getYourSpendApplicability(policies: OnyxCollection<Policy> | undefined): YourSpendApplicability {
    const paidGroupPolicyIDs: string[] = [];
    let isPaymentApplicable = false;
    for (const policy of Object.values(policies ?? {})) {
        if (policy?.id && isPaidGroupPolicy(policy)) {
            paidGroupPolicyIDs.push(policy.id);
            if (!isPaymentApplicable && arePaymentsEnabled(policy)) {
                isPaymentApplicable = true;
            }
        }
    }
    return {
        isApprovalApplicable: paidGroupPolicyIDs.length > 0,
        isPaymentApplicable,
        paidGroupPolicyIDs,
    };
}

const EMPTY_APPLICABILITY: YourSpendApplicability = {isApprovalApplicable: false, isPaymentApplicable: false, paidGroupPolicyIDs: []};

type YourSpendRowTotals = {
    total: number | undefined;
    currency: string | undefined;
};

type UseYourSpendDataReturn = {
    approvalRowState: YourSpendRowState;
    approvalTotals: YourSpendRowTotals;
    paymentRowState: YourSpendRowState;
    paymentTotals: YourSpendRowTotals;
    cardRows: YourSpendCardRow[];
    awaitingApprovalQuery: string;
    repaidLast30DaysQuery: string;
    // True while a queued or in-flight change would move this specific total, both offline
    // and after reconnect until the change is acknowledged. Its row renders greyed out
    // instead of showing a value we know may be wrong.
    isApprovalStale: boolean;
    isPaymentStale: boolean;
};

// Offline queue commands that move each "Your spend" total. Read from the action
// queue rather than inferred from a report's status, because a report can pass
// through several states offline (e.g. approve then pay) and only its final status
// would otherwise survive, dropping the earlier action's stale signal.
const YOUR_SPEND_APPROVAL_COMMANDS = new Set<string>([
    WRITE_COMMANDS.SUBMIT_REPORT,
    WRITE_COMMANDS.RETRACT_REPORT,
    WRITE_COMMANDS.APPROVE_MONEY_REQUEST,
    WRITE_COMMANDS.UNAPPROVE_EXPENSE_REPORT,
]);
const YOUR_SPEND_PAYMENT_COMMANDS = new Set<string>([
    WRITE_COMMANDS.PAY_MONEY_REQUEST,
    WRITE_COMMANDS.PAY_MONEY_REQUEST_WITH_WALLET,
    WRITE_COMMANDS.MARK_REPORT_PAYMENT_RECEIVED,
    WRITE_COMMANDS.CANCEL_PAYMENT,
]);
// Commands that change a report's total without moving it between buckets, so the bucket
// they affect is the one the report currently sits in. A same-currency edit recomputes the
// report total client-side without marking `pendingFields.total` (only cross-currency edits
// do), which is why these must be read from the queue rather than from the report. Expense
// creation is included because on an auto-submit workspace a new expense lands directly in an
// OUTSTANDING report, growing the "Awaiting approval" total. When it lands in an OPEN report
// instead, its reportID isn't in the submitted set so the bucketing below is a no-op.
const YOUR_SPEND_AMOUNT_COMMANDS = new Set<string>([
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_AMOUNT_AND_CURRENCY,
    WRITE_COMMANDS.DELETE_MONEY_REQUEST,
    WRITE_COMMANDS.REJECT_MONEY_REQUEST,
    WRITE_COMMANDS.REJECT_MONEY_REQUEST_IN_BULK,
    WRITE_COMMANDS.REQUEST_MONEY,
    WRITE_COMMANDS.CREATE_DISTANCE_REQUEST,
    WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE,
    WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE_RATE,
]);

function isYourSpendCommand(command: string): boolean {
    return YOUR_SPEND_APPROVAL_COMMANDS.has(command) || YOUR_SPEND_PAYMENT_COMMANDS.has(command) || YOUR_SPEND_AMOUNT_COMMANDS.has(command);
}

type YourSpendPendingBuckets = {
    // A queued offline change would move the "Awaiting approval" (status:outstanding) total.
    approval: boolean;
    // A queued offline change would move the "Repaid last 30 days" (status:paid) total.
    payment: boolean;
};

// The reports the user owns, split by the query scope each queued command must be checked
// against, plus the totals a report-level pending total change would move. State transitions
// are read from the queue. Amount changes keep a report in the same bucket, so the report's
// current status classifies them.
//
// Reduced to primitives (sorted ID signatures, not per-report maps) because this is
// the output Onyx deep-equals on every change to the REPORT collection.
type YourSpendReportsSignature = {
    // Owned reports on paid group workspaces. This is the scope of the "Awaiting approval" query.
    approvalScopeReportIDs: string;
    // All owned reports. The "Repaid last 30 days" query has no policy filter, so
    // repayments on IOU reports outside any workspace count too.
    paymentScopeReportIDs: string;
    // Owned OUTSTANDING (state & status SUBMITTED) reports on paid group workspaces. Drives the
    // search-refire key and gates the cached "Awaiting approval" total. It is folded into this
    // signature so the REPORT collection is scanned once per change rather than by a second selector.
    outstandingReportIDs: string;
    // The same reports with their totals. An edit from another device can reach an expense this device never
    // loaded, which the expense counter skips, so the report total is what moves the "Awaiting approval" key.
    outstandingReportTotals: string;
    // Status subsets used to bucket queued amount-affecting commands by the total they'd move.
    submittedReportIDs: string;
    reimbursedReportIDs: string;
    amount: YourSpendPendingBuckets;
};

const EMPTY_SPEND_REPORTS_SIGNATURE: YourSpendReportsSignature = {
    approvalScopeReportIDs: '',
    paymentScopeReportIDs: '',
    outstandingReportIDs: '',
    outstandingReportTotals: '',
    submittedReportIDs: '',
    reimbursedReportIDs: '',
    amount: {approval: false, payment: false},
};

function getYourSpendReportsSignature(reports: OnyxCollection<Report> | undefined, paidGroupPolicyIDs: string[], accountID: number): YourSpendReportsSignature {
    // Without a paid group workspace neither row renders, so skip scanning the collection.
    if (!reports || paidGroupPolicyIDs.length === 0) {
        return EMPTY_SPEND_REPORTS_SIGNATURE;
    }
    const signature: YourSpendReportsSignature = {...EMPTY_SPEND_REPORTS_SIGNATURE, amount: {approval: false, payment: false}};
    const policyIDSet = new Set(paidGroupPolicyIDs);
    const approvalScope: string[] = [];
    const paymentScope: string[] = [];
    const outstanding: string[] = [];
    const outstandingTotals: Record<string, string> = {};
    const submitted: string[] = [];
    const reimbursed: string[] = [];
    for (const report of Object.values(reports)) {
        if (report?.ownerAccountID !== accountID || report.statusNum === undefined) {
            continue;
        }
        paymentScope.push(report.reportID);
        const isOnPaidGroupPolicy = !!report.policyID && policyIDSet.has(report.policyID);
        if (isOnPaidGroupPolicy) {
            approvalScope.push(report.reportID);
        }
        const isSubmitted = isOnPaidGroupPolicy && report.statusNum === CONST.REPORT.STATUS_NUM.SUBMITTED;
        const isReimbursed = report.statusNum === CONST.REPORT.STATUS_NUM.REIMBURSED;
        if (isSubmitted) {
            submitted.push(report.reportID);
            // OUTSTANDING is the stricter subset (both state & status SUBMITTED) driving the search refire.
            if (report.stateNum === CONST.REPORT.STATE_NUM.SUBMITTED) {
                outstanding.push(report.reportID);
                outstandingTotals[report.reportID] = `${report.reportID}:${report.total ?? ''}:${report.currency ?? ''}`;
            }
        } else if (isReimbursed) {
            reimbursed.push(report.reportID);
        }
        if (report.pendingFields?.total == null) {
            continue;
        }
        if (isSubmitted) {
            signature.amount.approval = true;
        } else if (isReimbursed) {
            signature.amount.payment = true;
        }
    }
    signature.approvalScopeReportIDs = approvalScope.sort().join(',');
    signature.paymentScopeReportIDs = paymentScope.sort().join(',');
    signature.outstandingReportIDs = outstanding.sort().join(',');
    signature.outstandingReportTotals = outstanding.map((reportID) => outstandingTotals[reportID]).join(',');
    signature.submittedReportIDs = submitted.sort().join(',');
    signature.reimbursedReportIDs = reimbursed.sort().join(',');
    return signature;
}

// A queued "Your spend" command reduced to the only fields staleness needs. Full
// requests carry large optimistic/success/failure payloads that Onyx would deep-equal
// on every queue mutation.
type QueuedSpendRequest = {
    command: string;
    reportID: string | undefined;
};

function projectQueuedSpendRequests(requests: AnyRequest[] | undefined): QueuedSpendRequest[] {
    const projected: QueuedSpendRequest[] = [];
    for (const request of requests ?? []) {
        const command = request?.command;
        if (!command || !isYourSpendCommand(command)) {
            continue;
        }
        // Report-level commands carry `reportID`. Money-request commands (e.g. pay) carry `iouReportID`.
        const rawReportID = request.data?.reportID ?? request.data?.iouReportID;
        projected.push({command, reportID: typeof rawReportID === 'string' ? rawReportID : undefined});
    }
    return projected;
}

// The request currently being sent is moved out of PERSISTED_REQUESTS while in flight,
// but its total change hasn't been acknowledged yet, so it must keep its row greyed.
function projectOngoingSpendRequest(request: OnyxEntry<AnyRequest>): QueuedSpendRequest[] {
    return projectQueuedSpendRequests(request ? [request] : undefined);
}

function toReportIDSet(signature: string): Set<string> {
    return new Set(signature ? signature.split(',') : []);
}

// Which "Your spend" totals a queued change would move. The totals come from
// server-computed search snapshots we cannot recompute locally, so instead of
// patching a value we can't trust we detect that a relevant change is pending and
// grey only the affected total until the change is acknowledged.
//
// State transitions (submit / retract / approve / unapprove / pay / cancel) are read
// from the action queue: every queued command persists until it is sent, so a report
// that was approved and then paid keeps BOTH signals. Each command is scoped to the
// reports its query can actually contain. Approval commands are scoped to paid-group
// reports, and payment commands to any owned report (the repaid query has no policy filter).
// Amount changes (edit / delete / reject) don't move a report between buckets, so
// they're bucketed by the report's current status (see getYourSpendReportsSignature).
function getYourSpendPendingBuckets(reportsSignature: YourSpendReportsSignature, queuedRequests: QueuedSpendRequest[] | undefined): YourSpendPendingBuckets {
    const buckets: YourSpendPendingBuckets = {approval: reportsSignature.amount.approval, payment: reportsSignature.amount.payment};
    const approvalScope = toReportIDSet(reportsSignature.approvalScopeReportIDs);
    const paymentScope = toReportIDSet(reportsSignature.paymentScopeReportIDs);
    const submitted = toReportIDSet(reportsSignature.submittedReportIDs);
    const reimbursed = toReportIDSet(reportsSignature.reimbursedReportIDs);
    for (const {command, reportID} of queuedRequests ?? []) {
        if (YOUR_SPEND_AMOUNT_COMMANDS.has(command)) {
            if (!reportID) {
                // DeleteMoneyRequest carries only a transactionID. Expenses can't be deleted
                // from paid reports, so conservatively grey the approval total, but only
                // while an awaiting-approval report exists that the delete could be from.
                buckets.approval ||= submitted.size > 0;
            } else if (submitted.has(reportID)) {
                buckets.approval = true;
            } else if (reimbursed.has(reportID)) {
                buckets.payment = true;
            }
        } else if (YOUR_SPEND_APPROVAL_COMMANDS.has(command)) {
            buckets.approval ||= !!reportID && approvalScope.has(reportID);
        } else {
            buckets.payment ||= !!reportID && paymentScope.has(reportID);
        }
        if (buckets.approval && buckets.payment) {
            break;
        }
    }
    return buckets;
}

type FrozenSpendRow = {
    state: YourSpendRowState;
    totals: YourSpendRowTotals;
};

// The totals come from server-computed search snapshots we cannot refresh offline, so a row
// must not appear, disappear or change value while offline. It may only grey out. Local report
// mutations would otherwise move the row's state (e.g. approving the last outstanding report
// empties the OUTSTANDING signature and hides the row), producing inconsistent behaviour that
// depends on which snapshot happened to be cached. Replay the last settled online result for the
// whole offline session instead. Dropped when the query hash changes so a total from a previous
// workspace set isn't replayed for the new one.
function useOfflineFrozenSpendRow(isOffline: boolean, isApplicable: boolean, state: YourSpendRowState, totals: YourSpendRowTotals, queryHash: number | undefined): FrozenSpendRow {
    const [frozen, setFrozen] = useState<FrozenSpendRow | null>(null);
    const [frozenHash, setFrozenHash] = useState<number | undefined>(undefined);

    if (frozenHash !== queryHash) {
        setFrozen(null);
        setFrozenHash(queryHash);
    }

    // LOADING is deliberately not captured: replaying it offline would leave the row stuck in a skeleton.
    const isSettled = state === YOUR_SPEND_ROW_STATE.READY || state === YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY;
    if (!isOffline && isSettled && (frozen?.state !== state || frozen.totals.total !== totals.total || frozen.totals.currency !== totals.currency)) {
        setFrozen({state, totals});
    }

    if (!isApplicable || !isOffline || !frozen) {
        return {state, totals};
    }
    return frozen;
}

function getCardTotalsByCardID(snapshot: OnyxEntry<SearchResults>): Record<number, YourSpendRowTotals> | undefined {
    if (!snapshot?.data) {
        return undefined;
    }
    const totalsByCardID: Record<number, YourSpendRowTotals> = {};
    for (const key of Object.keys(snapshot.data)) {
        if (!isGroupEntry(key)) {
            continue;
        }
        const group = snapshot.data[key];
        if (!('cardID' in group) || !group.count) {
            continue;
        }
        totalsByCardID[group.cardID] = {total: group.total, currency: group.currency};
    }
    return totalsByCardID;
}

// The Search footer can answer a breakdown (e.g. non-reimbursable) on this same snapshot, and a response lands before
// its stamp does, so only a total known to be the plain one is the row's.
function isUnconfirmedTotal(searchResults: OnyxEntry<SearchResults>): boolean {
    return !!searchResults && getSnapshotFooterTotal(searchResults.search) !== CONST.SEARCH.FOOTER_TOTAL.TOTAL;
}

type BuildCardRowsParams = {
    displayableCards: TaggedCard[];
    companyCardTotalsByCardID: Record<number, YourSpendRowTotals> | undefined;
    reimbursableCardTotalsByCardID: Record<number, YourSpendRowTotals> | undefined;
    accountID: number;
    getCardSettings: (fundID: string) => OnyxEntry<ExpensifyCardSettings>;
};

function buildCardRows({displayableCards, companyCardTotalsByCardID, reimbursableCardTotalsByCardID, accountID, getCardSettings}: BuildCardRowsParams): YourSpendCardRow[] {
    const cardRows = displayableCards.reduce<YourSpendCardRow[]>((acc, {card, kind, isReimbursement}) => {
        const totals = (isReimbursement ? reimbursableCardTotalsByCardID : companyCardTotalsByCardID)?.[card.cardID];
        if (!totals) {
            return acc;
        }

        // Fallback for third-party cards with empty `lastFourPAN` and digits in `cardName`
        // (e.g. "CREDIT CARD...1234". No-space names fall through to ""). Ternary so
        // empty-string `lastFourPAN` also falls through.
        const lastFour = card.lastFourPAN ? card.lastFourPAN : lastFourNumbersFromCardName(card.cardName);
        if (!lastFour) {
            return acc;
        }

        let spentFraction: number | undefined;
        let remainingLimit: number | undefined;
        if (kind === YOUR_SPEND_CARD_KIND.EXPENSIFY) {
            const unapprovedExpenseLimit = card.nameValuePairs?.unapprovedExpenseLimit;
            // Without `availableSpend` we can't tell how much is left, so the bar stays hidden rather than reading as fully spent.
            if (unapprovedExpenseLimit && card.availableSpend !== undefined) {
                remainingLimit = Math.max(card.availableSpend, 0);
                spentFraction = 1 - card.availableSpend / unapprovedExpenseLimit;
            }
        }
        acc.push({
            cardID: card.cardID,
            lastFour,
            query: buildRecentCardTransactionsQuery(accountID, card.cardID, isReimbursement),
            total: totals.total,
            currency: totals.currency,
            spentFraction,
            remainingLimit,
            // A UK/EU card may carry no currency of its own, so its program settings decide the limit's currency, as on the card's Wallet page.
            limitCurrency: getCardOrFeedCurrency(card, kind === YOUR_SPEND_CARD_KIND.EXPENSIFY && card.fundID ? getCardSettings(card.fundID) : undefined),
            kind,
            bank: card.bank,
            fundID: card.fundID,
            isPersonal: isPersonalCard(card),
            isReimbursement,
        });
        return acc;
    }, []);
    // `sort` is stable, so cards with equal spend keep the order above.
    cardRows.sort((first, second) => (second.total ?? 0) - (first.total ?? 0));
    return cardRows;
}

function getYourSpendRowState({isApplicable, isOffline, searchResults}: GetYourSpendRowStateParams): YourSpendRowState {
    if (!isApplicable) {
        return YOUR_SPEND_ROW_STATE.HIDDEN;
    }
    if (isOffline && !searchResults) {
        return YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY;
    }
    if (!searchResults) {
        return YOUR_SPEND_ROW_STATE.LOADING;
    }
    if (!searchResults.search.count) {
        return YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY;
    }
    return YOUR_SPEND_ROW_STATE.READY;
}

function getLiveRowState(rawState: YourSpendRowState, shouldUseCached: boolean, isUnconfirmed: boolean, isOffline: boolean): YourSpendRowState {
    if (shouldUseCached) {
        return YOUR_SPEND_ROW_STATE.READY;
    }
    if (!isUnconfirmed || rawState !== YOUR_SPEND_ROW_STATE.READY) {
        return rawState;
    }
    // Online, Home's own search confirms a total soon. Offline nothing will, so the row hides as with no snapshot.
    return isOffline ? YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY : YOUR_SPEND_ROW_STATE.LOADING;
}

function useYourSpendData(): UseYourSpendDataReturn {
    const {accountID} = useCurrentUserPersonalDetails();
    const {isOffline} = useNetwork();

    const [applicability] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: getYourSpendApplicability});
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const [spendDataSignature] = useOnyx(ONYXKEYS.DERIVED.SPEND_DATA_SIGNATURE);

    const {isApprovalApplicable, isPaymentApplicable, paidGroupPolicyIDs} = applicability ?? EMPTY_APPLICABILITY;

    const awaitingApprovalQuery = buildAwaitingApprovalQuery(accountID, paidGroupPolicyIDs);
    const repaidLast30DaysQuery = buildRepaidLast30DaysQuery(accountID);

    const approvalQueryJSON = buildSearchQueryJSON(awaitingApprovalQuery);
    const paymentQueryJSON = buildSearchQueryJSON(repaidLast30DaysQuery);

    const [approvalSearchResults] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${approvalQueryJSON?.hash}`);
    const [paymentSearchResults] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${paymentQueryJSON?.hash}`);

    // Which totals a queued or in-flight change would move. We can't trust the
    // snapshots until those changes are acknowledged, so we grey only the affected
    // total to signal it may be stale rather than showing a value we know might be
    // wrong. This covers the whole offline session and the queue flush after
    // reconnecting, so the grey must not clear before the totals actually refresh.
    //
    // Also carries the OUTSTANDING (awaiting approval) report IDs: the home query results are
    // cached snapshots that are not patched when a report's state changes, so without this the
    // "Awaiting approval" total stays stale after the user approves their last outstanding
    // expense. Folding it into the search effect's key refires the search whenever a report
    // enters or leaves the OUTSTANDING state.
    const [reportsSignature] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: (reports) => getYourSpendReportsSignature(reports, paidGroupPolicyIDs, accountID),
    });
    const outstandingReportsSignature = reportsSignature?.outstandingReportIDs ?? '';
    const outstandingReportTotals = reportsSignature?.outstandingReportTotals ?? '';
    const reimbursedReportsSignature = reportsSignature?.reimbursedReportIDs ?? '';
    const [queuedSpendRequests] = useOnyx(ONYXKEYS.PERSISTED_REQUESTS, {selector: projectQueuedSpendRequests});
    const [ongoingSpendRequests] = useOnyx(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, {selector: projectOngoingSpendRequest});
    const pendingSpendBuckets = getYourSpendPendingBuckets(reportsSignature ?? EMPTY_SPEND_REPORTS_SIGNATURE, [...(queuedSpendRequests ?? []), ...(ongoingSpendRequests ?? [])]);

    // Destructure here so downstream memos depend only on the sub-records, not on
    // the parent value that's rebuilt on every CARD_FEED_ERRORS tick.
    const {cardsWithBrokenFeedConnection, personalCardsWithBrokenConnection} = useCardFeedErrors();

    // Memo anchor: the compiler does not auto-cache these calls, so downstream
    // memos would invalidate every render without it.
    const expensifyCards = getDisplayableExpensifyCards(cardList);
    const thirdPartyCards = getDisplayableThirdPartyCards(cardList, {cardsWithBrokenFeedConnection, personalCardsWithBrokenConnection});

    // Expensify Card rows come first so cards with equal spend keep that order after the spend sort below.
    const displayableCards: TaggedCard[] = [
        ...expensifyCards.map((card): TaggedCard => ({card, kind: YOUR_SPEND_CARD_KIND.EXPENSIFY, isReimbursement: false})),
        ...thirdPartyCards.map((card): TaggedCard => ({card, kind: YOUR_SPEND_CARD_KIND.THIRD_PARTY, isReimbursement: isPersonalCard(card)})),
    ];
    const hasCompanyCards = displayableCards.some(({isReimbursement}) => !isReimbursement);
    const hasReimbursementCards = displayableCards.some(({isReimbursement}) => isReimbursement);

    const companyCardGroupQueryJSON = hasCompanyCards ? buildSearchQueryJSON(buildCardGroupQuery(accountID, false)) : undefined;
    const reimbursableCardGroupQueryJSON = hasReimbursementCards ? buildSearchQueryJSON(buildCardGroupQuery(accountID, true)) : undefined;
    const companyCardGroupSnapshotKey = companyCardGroupQueryJSON ? (`${ONYXKEYS.COLLECTION.SNAPSHOT}${companyCardGroupQueryJSON.hash}` as const) : undefined;
    const reimbursableCardGroupSnapshotKey = reimbursableCardGroupQueryJSON ? (`${ONYXKEYS.COLLECTION.SNAPSHOT}${reimbursableCardGroupQueryJSON.hash}` as const) : undefined;
    useShowSearchSnapshots(
        [approvalQueryJSON?.hash, paymentQueryJSON?.hash, companyCardGroupQueryJSON?.hash, reimbursableCardGroupQueryJSON?.hash].filter((hash): hash is number => hash !== undefined),
    );

    // One selector reads the card-group snapshots and only the shown Expensify Cards' program settings, so an unrelated
    // card-program update doesn't rerender Home.
    const cardRows = useOnyxState((state) =>
        buildCardRows({
            displayableCards,
            companyCardTotalsByCardID: getCardTotalsByCardID(companyCardGroupSnapshotKey ? state[companyCardGroupSnapshotKey] : undefined),
            reimbursableCardTotalsByCardID: getCardTotalsByCardID(reimbursableCardGroupSnapshotKey ? state[reimbursableCardGroupSnapshotKey] : undefined),
            accountID,
            getCardSettings: (fundID) => state[`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${fundID}`],
        }),
    );

    const approvalRowStateRaw = getYourSpendRowState({isApplicable: isApprovalApplicable, isOffline, searchResults: approvalSearchResults});
    const paymentRowStateRaw = getYourSpendRowState({isApplicable: isPaymentApplicable, isOffline, searchResults: paymentSearchResults});

    const approvalTotalsRaw: YourSpendRowTotals = {total: approvalSearchResults?.search.total, currency: approvalSearchResults?.search.currency};
    const paymentTotalsRaw: YourSpendRowTotals = {total: paymentSearchResults?.search.total, currency: paymentSearchResults?.search.currency};

    // The Search screen reuses the same snapshot key and calls `search()` with
    // `shouldCalculateTotals: false`, wiping `count/total/currency` on the shared
    // snapshot and briefly flipping this row to HIDDEN_EMPTY between navigation
    // and the home re-fetch. Cache the last READY totals and reuse them when the
    // snapshot is loaded but its count has been wiped. A genuine `count === 0`
    // is still treated as empty. The approval cache is dropped whenever the query
    // hash changes (i.e. when the user joins/leaves a workspace) so a stale total
    // from the previous workspace set isn't reused for the new one.
    const [cachedApprovalReady, setCachedApprovalReady] = useState<YourSpendRowTotals | null>(null);
    const [cachedApprovalHash, setCachedApprovalHash] = useState<number | undefined>(undefined);
    const [cachedPaymentReady, setCachedPaymentReady] = useState<YourSpendRowTotals | null>(null);

    const approvalHash = approvalQueryJSON?.hash;
    if (cachedApprovalHash !== approvalHash) {
        setCachedApprovalReady(null);
        setCachedApprovalHash(approvalHash);
    }

    const isApprovalTotalUnconfirmed = isUnconfirmedTotal(approvalSearchResults);
    const isPaymentTotalUnconfirmed = isUnconfirmedTotal(paymentSearchResults);

    if (
        approvalRowStateRaw === YOUR_SPEND_ROW_STATE.READY &&
        !isApprovalTotalUnconfirmed &&
        (!cachedApprovalReady || cachedApprovalReady.total !== approvalTotalsRaw.total || cachedApprovalReady.currency !== approvalTotalsRaw.currency)
    ) {
        setCachedApprovalReady({total: approvalTotalsRaw.total, currency: approvalTotalsRaw.currency});
    }
    if (
        paymentRowStateRaw === YOUR_SPEND_ROW_STATE.READY &&
        !isPaymentTotalUnconfirmed &&
        (!cachedPaymentReady || cachedPaymentReady.total !== paymentTotalsRaw.total || cachedPaymentReady.currency !== paymentTotalsRaw.currency)
    ) {
        setCachedPaymentReady({total: paymentTotalsRaw.total, currency: paymentTotalsRaw.currency});
    }

    const approvalCount = approvalSearchResults?.search.count;
    const paymentCount = paymentSearchResults?.search.count;
    const approvalCountIsMissing = approvalCount === undefined || approvalCount === null;
    const paymentCountIsMissing = paymentCount === undefined || paymentCount === null;

    // Only bridge a wiped/missing count with the cached total while the user still owns an
    // OUTSTANDING report. An empty signature means nothing is awaiting approval, so the row
    // must hide immediately after approving the last expense. A zero-result search returns
    // no count, which would otherwise keep the stale cached total on screen.
    // An unconfirmed total is bridged the same way, and waits on Home's own refetch when nothing is cached.
    const shouldUseCachedApproval =
        ((approvalRowStateRaw === YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY && approvalCountIsMissing) || isApprovalTotalUnconfirmed) &&
        approvalSearchResults !== undefined &&
        cachedApprovalReady !== null &&
        cachedApprovalHash === approvalHash &&
        outstandingReportsSignature !== '';
    const shouldUseCachedPayment =
        ((paymentRowStateRaw === YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY && paymentCountIsMissing) || isPaymentTotalUnconfirmed) &&
        paymentSearchResults !== undefined &&
        cachedPaymentReady !== null;

    const approvalRowStateLive = getLiveRowState(approvalRowStateRaw, shouldUseCachedApproval, isApprovalTotalUnconfirmed, isOffline);
    const paymentRowStateLive = getLiveRowState(paymentRowStateRaw, shouldUseCachedPayment, isPaymentTotalUnconfirmed, isOffline);
    const approvalTotalsLive: YourSpendRowTotals = shouldUseCachedApproval && cachedApprovalReady ? cachedApprovalReady : approvalTotalsRaw;
    const paymentTotalsLive: YourSpendRowTotals = shouldUseCachedPayment && cachedPaymentReady ? cachedPaymentReady : paymentTotalsRaw;

    const {state: approvalRowState, totals: approvalTotals} = useOfflineFrozenSpendRow(isOffline, isApprovalApplicable, approvalRowStateLive, approvalTotalsLive, approvalHash);
    const {state: paymentRowState, totals: paymentTotals} = useOfflineFrozenSpendRow(isOffline, isPaymentApplicable, paymentRowStateLive, paymentTotalsLive, paymentQueryJSON?.hash);

    // One key per search, so a card charge does not also refetch the approval and payment totals.
    const fireCardGroupSearch = (queryJSON: SearchQueryJSON | undefined) => {
        if (isOffline || !queryJSON) {
            return;
        }
        search({
            queryJSON,
            searchKey: undefined,
            offset: 0,
            isLoading: false,
            shouldCalculateTotals: true,
            shouldUpdateLastSearchParams: false,
        });
    };

    const fireApprovalSearch = () => {
        if (isOffline || !isApprovalApplicable || !approvalQueryJSON) {
            return;
        }
        search({
            queryJSON: approvalQueryJSON,
            searchKey: undefined,
            offset: 0,
            isLoading: false,
            shouldCalculateTotals: true,
            shouldUpdateLastSearchParams: false,
        });
    };

    const firePaymentSearch = () => {
        if (isOffline || !isPaymentApplicable || !paymentQueryJSON) {
            return;
        }
        search({
            queryJSON: paymentQueryJSON,
            searchKey: undefined,
            offset: 0,
            isLoading: false,
            shouldCalculateTotals: true,
            shouldUpdateLastSearchParams: false,
        });
    };

    useTabFocusedRefresh(SCREENS.HOME, [isOffline, accountID, companyCardGroupQueryJSON?.hash, spendDataSignature?.cardExpenses ?? 0].join('|'), () =>
        fireCardGroupSearch(companyCardGroupQueryJSON),
    );
    useTabFocusedRefresh(SCREENS.HOME, [isOffline, accountID, reimbursableCardGroupQueryJSON?.hash, spendDataSignature?.cardExpenses ?? 0].join('|'), () =>
        fireCardGroupSearch(reimbursableCardGroupQueryJSON),
    );
    useTabFocusedRefresh(
        SCREENS.HOME,
        // The expense counter catches edits on a report that is already outstanding, which leave the report list unchanged.
        [isOffline, accountID, approvalQueryJSON?.hash, isApprovalApplicable ? 1 : 0, paidGroupPolicyIDs.join(','), outstandingReportTotals, spendDataSignature?.expenses ?? 0].join('|'),
        fireApprovalSearch,
    );
    useTabFocusedRefresh(SCREENS.HOME, [isOffline, accountID, paymentQueryJSON?.hash, isPaymentApplicable ? 1 : 0, reimbursedReportsSignature].join('|'), firePaymentSearch);

    return {
        approvalRowState,
        approvalTotals,
        paymentRowState,
        paymentTotals,
        cardRows,
        awaitingApprovalQuery,
        repaidLast30DaysQuery,
        isApprovalStale: pendingSpendBuckets.approval,
        isPaymentStale: pendingSpendBuckets.payment,
    };
}

export {YOUR_SPEND_CARD_KIND, YOUR_SPEND_ROW_STATE, getYourSpendApplicability, getYourSpendReportsSignature, getYourSpendRowState, useYourSpendData};
export type {YourSpendCardRow, YourSpendRowState, YourSpendRowTotals};
