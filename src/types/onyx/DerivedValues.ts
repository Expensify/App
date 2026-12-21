import type CONST from '@src/CONST';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import type {Card, ReportAction} from '.';
import type {CardList} from './Card';
import type {CardFeedWithDomainID} from './CardFeeds';
import type {Errors} from './OnyxCommon';
import type Report from './Report';
import type Rule from './Rule';
import type Transaction from './Transaction';
import type TransactionViolations from './TransactionViolation';

/** A report's display name, computed from the report and the data around it */
type ReportName = {
    reportName: string;

    /**
     * The report's stored `reportName`, without the display decoration that `reportName` adds, such as the archived suffix.
     * Only set for chat rooms for now, since room mentions are its only use (`<mention-report>` tags render the stored name).
     * Set it for other report types when another use needs it.
     */
    rawReportName?: string;
};

/** Report names keyed by reportID. A name is computed the first time it is read, so reading a name costs one report */
type ReportNamesDerivedValue = Record<string, ReportName>;

/** Whether each report is empty (has no visible messages), keyed by reportID */
type ReportEmptinessDerivedValue = Record<string, boolean>;

/** What a report needs from the current user, and its errors */
type ReportAttention = {
    /**
     * Whether the report requires attention from current user.
     */
    requiresAttention: boolean;

    /**
     * The green action badge (e.g. 'submit', 'approve', 'pay') of a report that requires attention.
     */
    actionBadge?: ValueOf<typeof CONST.REPORT.ACTION_BADGE>;

    /**
     * The reportActionID that the green action badge refers to.
     */
    actionTargetReportActionID?: string;

    reportErrors: Errors;

    /**
     * True when the report's errors show on its parent workspace chat instead of on the report itself, because the user
     * can see that chat. The LHN and the option lists then skip the report's own errors.
     */
    areErrorsShownOnParentChat: boolean;

    /**
     * Whether a transaction of the report has a violation the LHN shows a red dot for.
     */
    hasViolationsToDisplayInLHN: boolean;

    /**
     * The reportID of the one-transaction thread report, if applicable.
     */
    oneTransactionThreadReportID?: string;
};

/** The attention of each report, keyed by reportID */
type ReportAttentionDerivedValue = Record<string, ReportAttention>;

/** The red or green dot of a report and the action badge that replaces it */
type ReportStatus = {
    /** The dot the LHN shows for the report: red, green, or undefined for none */
    brickRoadStatus: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS> | undefined;

    /**
     * The action badge to display instead of the GBR/RBR dot (e.g. 'submit', 'approve', 'pay', 'fix').
     */
    actionBadge?: ValueOf<typeof CONST.REPORT.ACTION_BADGE>;

    /**
     * The reportActionID that the action badge refers to, used for deep linking when the LHN row is pressed.
     */
    actionTargetReportActionID?: string;

    /**
     * True when this report (typically a child expense report) has a red dot reason that its parent workspace chat
     * shows too. We track it separately from `brickRoadStatus` because the child's own red dot is hidden when the
     * parent workspace chat is accessible.
     */
    needsParentChatErrorPropagation: boolean;
};

/** The status of each report, keyed by reportID. A status is computed the first time it is read */
type ReportStatusDerivedValue = Record<string, ReportStatus>;

/**
 * The transactions and violations of a report.
 */
type ReportTransactionsAndViolations = {
    /**
     * The transactions of the report.
     */
    transactions: Record<string, Transaction>;
    /**
     * The violations of the report.
     */
    violations: Record<string, TransactionViolations>;
};

/**
 * The derived value for report transactions.
 */
type ReportTransactionsAndViolationsDerivedValue = Record<string, ReportTransactionsAndViolations>;

/**
 * The derived value for report outstanding reports.
 */
type OutstandingReportsByPolicyIDDerivedValue = Record<string, OnyxCollection<Report>>;

/**
 * The workspace approval workflow rules, grouped by the policy ID they belong to.
 */
type ApprovalRulesByPolicyIDDerivedValue = Record<string, NonNullable<OnyxCollection<Rule>>>;

/**
 * The derived value for visible report actions.
 */
type VisibleReportActionsDerivedValue = Record<string, Record<string, boolean>>;

/**
 * The errors of a card.
 */
type CardErrors = {
    errors?: Card['errors'];
    /**
     * The form field errors of the card.
     */
    errorFields?: Card['errorFields'];
    /**
     * Whether the card has a pending action.
     */
    pendingAction?: Card['pendingAction'];
};

/**
 * The state of card feed errors.
 */
type CardFeedErrorState = {
    /**
     * Whether to show the RBR for a specific feed within a workspace/domain.
     * This will be true, if any of the below conditions are true:
     * - There are failed card assignments for the feed.
     * - There are errors for the workspace/domain.
     * - There are errors for the feed.
     * - The feed connection is broken.
     */
    shouldShowRBR: boolean;

    /**
     * Whether a specific feed within a workspace/domain has errors.
     */
    hasFeedErrors: boolean;

    hasWorkspaceErrors: boolean;

    /**
     * Whether some feed connection is broken. This stays true for as long as the connection is broken, so the
     * Company cards page keeps offering the "log into your bank" fix and the reconnect can complete.
     */
    isFeedConnectionBroken: boolean;

    /**
     * Whether we should still actively prompt the user about the broken connection (the RBR dots and the
     * time-sensitive home task). Unlike `isFeedConnectionBroken` this turns false once the connection has been
     * unresolved past the grace period, so we stop nagging without taking away the ability to fix it.
     */
    shouldPromptBrokenConnection: boolean;

    /**
     * Whether a card on the feed reports something its holder has to act on, which covers the scrape statuses
     * `isFeedConnectionBroken` ignores (e.g. 434, the bank changing the account number). The wallet sends those
     * cards to the Company cards page, so that page has to offer the same fix for them.
     */
    hasFeedConnectionIssue: boolean;
};

/**
 * The errors of a card feed.
 */
type FeedErrors = CardFeedErrorState & {
    feedErrors?: Errors;
    /**
     * The errors of all cards for a specific feed within a workspace/domain.
     */
    cardErrors: Record<string, CardErrors>;
    /**
     * The errors of the workspace/domain.
     */
    workspaceErrors?: Errors;
};

/**
 * The errors of all card feeds.
 */
type CardFeedErrorsObject = Record<CardFeedWithDomainID, FeedErrors>;

/**
 * The errors of card feeds.
 */
type CardFeedErrors = {
    /**
     * The errors of all card feeds by feed name with domain ID.
     */
    cardFeedErrors: CardFeedErrorsObject;

    cardsWithBrokenFeedConnection: Record<string, Card>;
    personalCardsWithBrokenConnection: Record<string, Card>;
    shouldShowRbrForWorkspaceAccountID: Record<number, boolean>;
    shouldShowRbrForFeedNameWithDomainID: Record<string, boolean>;
    all: CardFeedErrorState;
    companyCards: CardFeedErrorState;
    expensifyCard: CardFeedErrorState;
    personalCard: CardFeedErrorState;
};

/**
 * The derived value for card feed errors.
 */
type CardFeedErrorsDerivedValue = CardFeedErrors;

/**
 * The derived value for merged non-personal and workspace card feeds.
 */
type NonPersonalAndWorkspaceCardListDerivedValue = CardList;

/**
 * The derived value for sorted report actions, last report actions, and cached transaction thread report IDs.
 */
type SortedReportActionsDerivedValue = {
    /** Sorted report actions keyed by report ID */
    sortedActions: Record<string, ReportAction[]>;
    /** Last report action for each report, keyed by report ID */
    lastActions: Record<string, ReportAction>;
    /** Transaction thread report IDs keyed by parent report action ID */
    transactionThreadIDs: Record<string, string | undefined>;
};

/**
 * The derived value for merged personal and workspace card feeds.
 */
type PersonalAndWorkspaceCardListDerivedValue = CardList;

/**
 * The derived value mapping each user's login (lowercased) to their accountID.
 *
 * Replaces the imperative `emailToPersonalDetailsCache` login lookup that was built via `Onyx.connect`
 * in `PersonalDetailsUtils` (see issue #66391). Keys are lowercased since logins/emails are case-insensitive.
 */
type LoginToAccountIDMapDerivedValue = Record<string, number>;

/**
 * Counters that move when spend data changes, used by the Home cards to know a refetch is owed.
 */
type SpendDataSignatureDerivedValue = {
    /** Moves on every change to any expense */
    expenses: number;

    /** Moves only on changes to expenses charged to one of the user's cards */
    cardExpenses: number;
};

/**
 * Maps a participant set to the reportID of its 1:1 (or system) chat, for the accountID it was built for.
 */
type OneOnOneChatReportIDsDerivedValue = {
    reportIDs: Record<string, string>;
    accountID?: number;
};

export type {
    ReportName,
    ReportNamesDerivedValue,
    ReportEmptinessDerivedValue,
    ReportAttention,
    ReportAttentionDerivedValue,
    ReportStatus,
    ReportStatusDerivedValue,
    ReportTransactionsAndViolationsDerivedValue,
    ReportTransactionsAndViolations,
    OutstandingReportsByPolicyIDDerivedValue,
    ApprovalRulesByPolicyIDDerivedValue,
    VisibleReportActionsDerivedValue,
    SortedReportActionsDerivedValue,
    NonPersonalAndWorkspaceCardListDerivedValue,
    PersonalAndWorkspaceCardListDerivedValue,
    CardFeedErrorsDerivedValue,
    LoginToAccountIDMapDerivedValue,
    SpendDataSignatureDerivedValue,
    OneOnOneChatReportIDsDerivedValue,
    CardFeedErrorsObject,
    CardFeedErrorState,
    CardFeedErrors,
    CardErrors,
};
