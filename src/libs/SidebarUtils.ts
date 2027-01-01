import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';
import type {ReportsToDisplayInLHN} from '@hooks/useSidebarOrderedReports';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    BankAccountList,
    Card,
    PersonalDetailsList,
    PolicyTagLists,
    ReportActions,
    ReportAttributesDerivedValue,
    ReportMetadata,
    ReportNameValuePairs,
    Transaction,
    TransactionViolation,
    VisibleReportActions,
} from '@src/types/onyx';
import type {ReportAttributes, ReportNamesDerivedValue} from '@src/types/onyx/DerivedValues';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type Policy from '@src/types/onyx/Policy';
import type PriorityMode from '@src/types/onyx/PriorityMode';
import type Report from '@src/types/onyx/Report';
import type ReportAction from '@src/types/onyx/ReportAction';
import type Rule from '@src/types/onyx/Rule';
import type Session from '@src/types/onyx/Session';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {isValid, startOfDay, subMonths} from 'date-fns';

import type {BillPayHistoryParticipantInfo} from './getBillPayHistoryText';
import type {OptionData} from './ReportUtils';

import {isAnonymousUser} from './actions/Session';
import DateUtils from './DateUtils';
import isInConciergeConversation from './isInConciergeConversation';
import Log from './Log';
import {shouldUseFullTitleForOption} from './OptionsListUtils';
import {getPersonalDetailsForAccountIDs} from './PersonalDetailsUtils';
import {getIOUReportIDFromReportActionPreview, getReportAction} from './ReportActionsUtils';
import {getReportAlternateText, getWelcomeMessage} from './ReportAlternateTextUtils';
import {getReportName} from './ReportNameUtils';
import {
    canUserPerformWriteAction as canUserPerformWriteActionUtil,
    excludeParticipantsForDisplay,
    getAllReportActionsErrorsAndReportActionThatRequiresAttention,
    getChatRoomSubtitle,
    getDisplayNamesWithTooltips,
    getIcons,
    getParticipantsAccountIDsForDisplay,
    getPendingDeleteMemberAccountIDs,
    getReceiptUploadErrorReason,
    getReportLastVisibleActionCreated,
    getReportMetadata,
    getReportNotificationPreference,
    getReportParticipantsTitle,
    getViolatingReportIDForRBRInLHN,
    hasExpensifyGuidesEmails,
    hasReportErrorsOtherThanFailedReceipt,
    isArchivedNonExpenseReport,
    isArchivedReport,
    isChatRoom,
    isChatThread,
    isConciergeChatReport,
    isExpenseOrBillReport,
    isExpenseRequest,
    isHiddenForCurrentUser,
    isInvoiceReport,
    isIOUOwnedByCurrentUser,
    isJoinRequestInAdminRoom,
    isMoneyRequestReport,
    isOneOnOneChat,
    isOneTransactionThread,
    isPolicyExpenseChat,
    isPublicRoom,
    isSelfDM,
    isSystemChat as isSystemChatUtil,
    isTaskReport,
    isTripRoom,
    isUnread,
    isUnreadWithMention,
    isUnsupportedReportType,
    shouldReportBeInOptionList,
    shouldReportShowSubscript,
} from './ReportUtils';
import StringUtils from './StringUtils';

function compareStringDates(a: string, b: string): 0 | 1 | -1 {
    if (a < b) {
        return -1;
    }
    if (a > b) {
        return 1;
    }
    return 0;
}

const NUMERIC_PAD_WIDTH = 15;
const DIGIT_SEQUENCE = /\d+/g;

/**
 * Persists across renders so sort keys are computed at most once per unique display name.
 */
const sortKeyCache = new Map<string, string>();

/**
 * Reports already reported by the `[ChatReportLHN]` diagnostic log, so a stuck row is logged once per session
 * instead of on every LHN recompute.
 */
const loggedChatReportIDs = new Set<string>();

/**
 * Builds a normalized sort key for fast string comparison using plain < / > operators.
 * Lowercases and folds accents in the name, then zero-pads numeric segments ("Report 2" → "report 000000000000002")
 * so that numeric ordering is preserved without Intl.Collator.
 *
 * Results are cached for the current LHN categorization so each unique name pays the cost only once per categorization.
 */
function buildSortKey(displayName: string): string {
    const cached = sortKeyCache.get(displayName);
    if (cached !== undefined) {
        return cached;
    }

    const key = StringUtils.normalizeAccents(displayName.toLowerCase()).replaceAll(DIGIT_SEQUENCE, (match) => match.padStart(NUMERIC_PAD_WIDTH, '0'));
    sortKeyCache.set(displayName, key);
    return key;
}

/**
 * A mini report object that contains only the necessary information to sort reports.
 * This is used to avoid copying the entire report object and only the necessary information.
 */
type MiniReport = {
    reportID?: string;
    displayName: string;
    sortKey: string;
    lastVisibleActionCreated?: string;
};

type ShouldDisplayReportInLHNParams = {
    report: Report;
    policy: OnyxEntry<Policy>;
    reports: OnyxCollection<Report>;
    currentReportId: string | undefined;
    isInFocusMode: boolean;
    isDefaultRoomsBetaEnabled: boolean;
    isBillPayBetaEnabled?: boolean;
    /** Hides the Concierge DM and its threads, which the Concierge page lists instead */
    shouldHideConciergeConversations?: boolean;
    transactionViolations: OnyxCollection<TransactionViolation[]>;
    hasDraftComment: boolean;
    transactions: OnyxCollection<Transaction>;
    isOffline: boolean;
    isReportArchived?: boolean;
    reportAttributes?: ReportAttributesDerivedValue['reports'];
    currentUserLogin: string;
    currentUserAccountID: number;
    hasGuidesEmails: boolean;
    conciergeReportID: string | undefined;
    session: OnyxEntry<Session>;
};

function shouldDisplayReportInLHN({
    report,
    policy,
    reports,
    currentReportId,
    isInFocusMode,
    isDefaultRoomsBetaEnabled,
    isBillPayBetaEnabled = false,
    shouldHideConciergeConversations = false,
    transactionViolations,
    hasDraftComment,
    transactions,
    isOffline,
    isReportArchived,
    reportAttributes,
    currentUserAccountID,
    currentUserLogin,
    conciergeReportID,
    hasGuidesEmails,
    session,
}: ShouldDisplayReportInLHNParams) {
    if (!report) {
        return {shouldDisplay: false};
    }

    if (isUnsupportedReportType(report.type, isBillPayBetaEnabled)) {
        return {shouldDisplay: false};
    }

    if (shouldHideConciergeConversations && isInConciergeConversation(report.reportID, conciergeReportID, reports)) {
        return {shouldDisplay: false};
    }

    // Get report metadata and status
    const parentReportAction = getReportAction(report?.parentReportID, report?.parentReportActionID);
    const doesReportHaveViolations = !!getViolatingReportIDForRBRInLHN(report, transactionViolations, policy);
    const isHidden = isHiddenForCurrentUser(report);
    const isFocused = report.reportID === currentReportId;
    const chatReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${report?.chatReportID}`];
    const parentReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${report.parentReportID}`];
    const hasErrorsOtherThanFailedReceipt = hasReportErrorsOtherThanFailedReceipt(
        report,
        chatReport,
        doesReportHaveViolations,
        transactionViolations,
        transactions,
        isOffline,
        reportAttributes,
    );
    const isReportInAccessible = report?.errorFields?.notFound;
    if (isOneTransactionThread(report, parentReport, parentReportAction, isOffline)) {
        return {shouldDisplay: false};
    }

    // Handle reports with errors
    if (hasErrorsOtherThanFailedReceipt && !isReportInAccessible) {
        return {shouldDisplay: true, hasErrorsOtherThanFailedReceipt: true};
    }

    // Check if report should override hidden status
    const requiresAttention = reportAttributes?.[report?.reportID]?.requiresAttention;
    const isSystemChat = isSystemChatUtil(report);
    const shouldOverrideHidden =
        hasDraftComment ||
        hasErrorsOtherThanFailedReceipt ||
        isFocused ||
        // An anonymous user can only access public rooms, and such a room's notification preference
        // defaults to `hidden`. Without this, opening a thread inside the room (which steals focus)
        // drops the room from the LHN, leaving the anon user unable to return to it. See #92672.
        (isPublicRoom(report) && isAnonymousUser(session)) ||
        isSystemChat ||
        !!report.isPinned ||
        requiresAttention ||
        (report.isOwnPolicyExpenseChat && !isReportArchived);

    if (isHidden && !shouldOverrideHidden) {
        return {shouldDisplay: false};
    }

    // Final check for display eligibility
    const shouldDisplay = shouldReportBeInOptionList({
        report,
        chatReport,
        currentReportId,
        isInFocusMode,
        isDefaultRoomsBetaEnabled,
        isBillPayBetaEnabled,
        excludeEmptyChats: true,
        doesReportHaveViolations,
        hasDraftComment,
        includeSelfDM: true,
        isReportArchived,
        requiresAttention,
        // `requiresAttention` comes from reportAttributes, which already applies the pending-DEW-approve check with the
        // real metadata. The metadata below is only read before reportAttributes has computed this report.
        pendingExpenseActionMetadata: undefined,
        derivedIsEmptyReport: reportAttributes?.[report?.reportID]?.isEmpty,
        currentUserLogin,
        currentUserAccountID,
        conciergeReportID,
        hasGuidesEmails,
        isOffline,
    });

    return {shouldDisplay};
}

/** The LHN set produced by the most recent build, read on report open to detect unread chats the LHN did not surface. */
let lastReportsToDisplayInLHN: ReportsToDisplayInLHN | undefined;

/** The values a flagged LHN entry carries on top of its report */
type FlaggedLHNEntryFields = {
    requiresAttention: boolean;
    hasErrorsOtherThanFailedReceipt: boolean | undefined;
    isUnreadReport: boolean;
    lastVisibleActionCreatedForInboxTab: string;
};

/** Source report of each flagged entry (a spread copy), so an unchanged report can reuse its entry */
const flaggedLHNEntrySources = new WeakMap<ReportsToDisplayInLHN[string], Report>();

function toFlaggedLHNEntry(report: Report, fields: FlaggedLHNEntryFields): ReportsToDisplayInLHN[string] {
    const entry = {...report, ...fields};
    flaggedLHNEntrySources.set(entry, report);
    return entry;
}

/** Whether the existing flagged entry was built from this report with these values */
function isFlaggedLHNEntryUpToDate(existingEntry: ReportsToDisplayInLHN[string] | undefined, report: Report, fields: FlaggedLHNEntryFields): boolean {
    if (!existingEntry) {
        return false;
    }
    return (
        flaggedLHNEntrySources.get(existingEntry) === report &&
        existingEntry.requiresAttention === fields.requiresAttention &&
        existingEntry.hasErrorsOtherThanFailedReceipt === fields.hasErrorsOtherThanFailedReceipt &&
        existingEntry.isUnreadReport === fields.isUnreadReport &&
        existingEntry.lastVisibleActionCreatedForInboxTab === fields.lastVisibleActionCreatedForInboxTab
    );
}

/** Used to detect when the focused report changes, so its LHN state is captured before the rebuild that opening triggers. */
let lastBuildCurrentReportId: string | undefined;

/** The LHN state of the report that just became focused, captured before the rebuild that force-includes it. */
let lhnUnreadStateBeforeFocus: {reportID: string; state: LHNUnreadState} | undefined;

type LHNUnreadState = 'unread' | 'notBold' | 'notListed';

function readLHNUnreadState(reportID: string): LHNUnreadState {
    const displayedReport = lastReportsToDisplayInLHN?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    if (!displayedReport) {
        return 'notListed';
    }
    return displayedReport.isUnreadReport ? 'unread' : 'notBold';
}

function rememberLHNUnreadStateBeforeFocus(currentReportId: string | undefined) {
    if (currentReportId === lastBuildCurrentReportId) {
        return;
    }
    lastBuildCurrentReportId = currentReportId;
    lhnUnreadStateBeforeFocus = currentReportId && lastReportsToDisplayInLHN ? {reportID: currentReportId, state: readLHNUnreadState(currentReportId)} : undefined;
}

function getLHNUnreadState(reportID: string): LHNUnreadState {
    if (lhnUnreadStateBeforeFocus?.reportID === reportID) {
        return lhnUnreadStateBeforeFocus.state;
    }
    return readLHNUnreadState(reportID);
}

function getReportsToDisplayInLHN({
    currentReportId,
    reports,
    policies,
    isDefaultRoomsBetaEnabled,
    isBillPayBetaEnabled = false,
    shouldHideConciergeConversations = false,
    priorityMode,
    draftComments,
    transactionViolations,
    transactions,
    isOffline,
    currentUserLogin,
    currentUserAccountID,
    reportNameValuePairs,
    reportAttributes,
    conciergeReportID,
    guideAccountIDs,
    session,
}: {
    currentReportId: string | undefined;
    reports: OnyxCollection<Report>;
    policies: OnyxCollection<Policy>;
    isDefaultRoomsBetaEnabled: boolean;
    isBillPayBetaEnabled?: boolean;
    shouldHideConciergeConversations?: boolean;
    priorityMode: OnyxEntry<PriorityMode>;
    draftComments: OnyxCollection<string>;
    transactionViolations: OnyxCollection<TransactionViolation[]>;
    transactions: OnyxCollection<Transaction>;
    isOffline: boolean;
    currentUserLogin: string;
    currentUserAccountID: number;
    reportNameValuePairs?: OnyxCollection<ReportNameValuePairs>;
    reportAttributes?: ReportAttributesDerivedValue['reports'];
    guideAccountIDs?: number[];
    conciergeReportID: string | undefined;
    session: OnyxEntry<Session>;
}) {
    rememberLHNUnreadStateBeforeFocus(currentReportId);

    const isInFocusMode = priorityMode === CONST.PRIORITY_MODE.GSD;
    const allReportsDictValues = reports ?? {};
    const reportsToDisplay: ReportsToDisplayInLHN = {};

    for (const [reportID, report] of Object.entries(allReportsDictValues)) {
        if (!report) {
            continue;
        }

        const reportDraftComment = draftComments?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${report.reportID}`];
        const isReportArchived = isArchivedReport(reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`]);

        const {shouldDisplay, hasErrorsOtherThanFailedReceipt} = shouldDisplayReportInLHN({
            report,
            policy: policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`],
            reports,
            currentReportId,
            isInFocusMode,
            isDefaultRoomsBetaEnabled,
            isBillPayBetaEnabled,
            shouldHideConciergeConversations,
            transactionViolations,
            hasDraftComment: !!reportDraftComment,
            transactions,
            isOffline,
            isReportArchived,
            reportAttributes,
            currentUserLogin,
            hasGuidesEmails: hasExpensifyGuidesEmails(Object.keys(report.participants ?? {}).map(Number), guideAccountIDs),
            currentUserAccountID,
            conciergeReportID,
            session,
        });

        if (shouldDisplay) {
            const requiresAttention = reportAttributes?.[report?.reportID]?.requiresAttention ?? false;
            const oneTransactionThreadReport = getOneTransactionThreadReportForLHN(report, reports, reportAttributes);
            const isUnreadReport = getIsUnreadReportForInboxTab(report, oneTransactionThreadReport, isReportArchived, reportAttributes?.[report?.reportID]?.isEmpty);
            const lastVisibleActionCreatedForInboxTab = getReportLastVisibleActionCreated(report, oneTransactionThreadReport);
            reportsToDisplay[reportID] =
                requiresAttention || hasErrorsOtherThanFailedReceipt || isUnreadReport
                    ? toFlaggedLHNEntry(report, {requiresAttention, hasErrorsOtherThanFailedReceipt, isUnreadReport, lastVisibleActionCreatedForInboxTab})
                    : report;
        }
    }

    lastReportsToDisplayInLHN = reportsToDisplay;
    return reportsToDisplay;
}

type UpdateReportsToDisplayInLHNProps = {
    displayedReports: ReportsToDisplayInLHN;
    reports: OnyxCollection<Report>;
    policies: OnyxCollection<Policy>;
    updatedReportsKeys: string[];
    currentReportId: string | undefined;
    isInFocusMode: boolean;
    isDefaultRoomsBetaEnabled: boolean;

    /** Defaults to false, so bills stay hidden unless the caller has the newDotBillPay beta */
    isBillPayBetaEnabled?: boolean;
    /** Hides the Concierge DM and its threads, which the Concierge page lists instead */
    shouldHideConciergeConversations?: boolean;
    transactionViolations: OnyxCollection<TransactionViolation[]>;
    reportNameValuePairs?: OnyxCollection<ReportNameValuePairs>;
    reportAttributes?: ReportAttributesDerivedValue['reports'];
    draftComments: OnyxCollection<string>;
    transactions: OnyxCollection<Transaction>;
    isOffline: boolean;
    currentUserLogin: string;
    currentUserAccountID: number;
    guideAccountIDs?: number[];
    conciergeReportID: string | undefined;
    session: OnyxEntry<Session>;
};

function updateReportsToDisplayInLHN({
    displayedReports,
    reports,
    policies,
    updatedReportsKeys,
    currentReportId,
    isInFocusMode,
    isDefaultRoomsBetaEnabled,
    isBillPayBetaEnabled = false,
    shouldHideConciergeConversations = false,
    transactionViolations,
    reportNameValuePairs,
    reportAttributes,
    draftComments,
    transactions,
    isOffline,
    currentUserLogin,
    currentUserAccountID,
    conciergeReportID,
    guideAccountIDs,
    session,
}: UpdateReportsToDisplayInLHNProps) {
    rememberLHNUnreadStateBeforeFocus(currentReportId);

    // Use a lazy copy to avoid creating a new object reference when no entries actually change.
    let displayedReportsCopy: ReportsToDisplayInLHN | undefined;
    const getMutableCopy = (): ReportsToDisplayInLHN => {
        if (!displayedReportsCopy) {
            displayedReportsCopy = {...displayedReports};
        }
        return displayedReportsCopy;
    };

    for (const reportID of updatedReportsKeys) {
        const report = reports?.[reportID];
        if (!report) {
            if (reportID in displayedReports) {
                delete getMutableCopy()[reportID];
            }
            continue;
        }

        // Get the specific draft comment for this report instead of using a single draft comment for all reports
        // This fixes the issue where the current report's draft comment was incorrectly used to filter all reports
        const reportDraftComment = draftComments?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${report.reportID}`];
        const isReportArchived = isArchivedReport(reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`] ?? {});

        const {shouldDisplay, hasErrorsOtherThanFailedReceipt} = shouldDisplayReportInLHN({
            report,
            policy: policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`],
            reports,
            currentReportId,
            isInFocusMode,
            isDefaultRoomsBetaEnabled,
            isBillPayBetaEnabled,
            shouldHideConciergeConversations,
            transactionViolations,
            hasDraftComment: !!reportDraftComment,
            transactions,
            isOffline,
            isReportArchived,
            reportAttributes,
            currentUserLogin,
            hasGuidesEmails: hasExpensifyGuidesEmails(Object.keys(report.participants ?? {}).map(Number), guideAccountIDs),
            currentUserAccountID,
            conciergeReportID,
            session,
        });

        if (shouldDisplay) {
            const requiresAttention = reportAttributes?.[report?.reportID]?.requiresAttention ?? false;
            const oneTransactionThreadReport = getOneTransactionThreadReportForLHN(report, reports, reportAttributes);
            const isUnreadReport = getIsUnreadReportForInboxTab(report, oneTransactionThreadReport, isReportArchived, reportAttributes?.[report?.reportID]?.isEmpty);
            const lastVisibleActionCreatedForInboxTab = getReportLastVisibleActionCreated(report, oneTransactionThreadReport);
            const hasFlags = requiresAttention || hasErrorsOtherThanFailedReceipt || isUnreadReport;
            const existingEntry = displayedReports[reportID];

            if (hasFlags) {
                const fields = {requiresAttention, hasErrorsOtherThanFailedReceipt, isUnreadReport, lastVisibleActionCreatedForInboxTab};
                if (!isFlaggedLHNEntryUpToDate(existingEntry, report, fields)) {
                    getMutableCopy()[reportID] = toFlaggedLHNEntry(report, fields);
                }
            } else if (existingEntry !== report) {
                getMutableCopy()[reportID] = report;
            }
        } else if (reportID in displayedReports) {
            delete getMutableCopy()[reportID];
        }
    }

    lastReportsToDisplayInLHN = displayedReportsCopy ?? displayedReports;
    return lastReportsToDisplayInLHN;
}
/**
 * Categorizes reports into their respective LHN groups
 */
function categorizeReportsForLHN(
    reportsToDisplay: ReportsToDisplayInLHN,
    reportsDrafts: Record<string, boolean> | undefined,
    reportAttributes: ReportAttributesDerivedValue['reports'] | undefined,
    archivedReportIDs?: Set<string>,
) {
    sortKeyCache.clear();

    const pinnedAndGBRReports: MiniReport[] = [];
    const errorReports: MiniReport[] = [];
    const draftReports: MiniReport[] = [];
    const nonArchivedReports: MiniReport[] = [];
    const archivedReports: MiniReport[] = [];

    for (const report of Object.values(reportsToDisplay)) {
        if (!report) {
            continue;
        }

        const reportID = report.reportID;
        const displayName = getReportName(report, reportAttributes?.[report.reportID]?.reportName);
        const miniReport: MiniReport = {
            reportID,
            displayName,
            sortKey: buildSortKey(displayName),
            lastVisibleActionCreated: report.lastVisibleActionCreated,
        };

        const isPinned = !!report.isPinned;
        const requiresAttention = !!report?.requiresAttention;

        if (isPinned || requiresAttention) {
            pinnedAndGBRReports.push(miniReport);
            continue;
        }

        const isArchived = isArchivedNonExpenseReport(report, !!archivedReportIDs?.has(reportID));
        const hasErrors = !!report.hasErrorsOtherThanFailedReceipt && !isArchived;

        if (hasErrors) {
            errorReports.push(miniReport);
        } else if (reportsDrafts?.[reportID]) {
            draftReports.push(miniReport);
        } else if (isArchived) {
            archivedReports.push(miniReport);
        } else {
            nonArchivedReports.push(miniReport);
        }
    }

    return {
        pinnedAndGBRReports,
        errorReports,
        draftReports,
        nonArchivedReports,
        archivedReports,
    };
}

/**
 * Sorts categorized reports and returns new sorted arrays (pure function).
 * This function does not mutate the input and returns new arrays for better testability.
 */
function sortCategorizedReports(
    categories: {
        pinnedAndGBRReports: MiniReport[];
        errorReports: MiniReport[];
        draftReports: MiniReport[];
        nonArchivedReports: MiniReport[];
        archivedReports: MiniReport[];
    },
    isInDefaultMode: boolean,
    localeCompare: LocaleContextProps['localeCompare'],
): {
    pinnedAndGBRReports: MiniReport[];
    errorReports: MiniReport[];
    draftReports: MiniReport[];
    nonArchivedReports: MiniReport[];
    archivedReports: MiniReport[];
} {
    const {pinnedAndGBRReports, errorReports, draftReports, nonArchivedReports, archivedReports} = categories;

    const compareDisplayNames = (a: MiniReport, b: MiniReport) => {
        if (a.sortKey < b.sortKey) {
            return -1;
        }
        if (a.sortKey > b.sortKey) {
            return 1;
        }
        if (!a.displayName || !b.displayName) {
            return 0;
        }
        // Sort keys tied — fall back to Collator for locale-correct ordering
        return localeCompare(a.displayName, b.displayName);
    };

    const compareDatesDesc = (a: MiniReport, b: MiniReport) =>
        a?.lastVisibleActionCreated && b?.lastVisibleActionCreated ? compareStringDates(b.lastVisibleActionCreated, a.lastVisibleActionCreated) : 0;

    const compareNonArchivedDefault = (a: MiniReport, b: MiniReport) => {
        const compareDates = compareDatesDesc(a, b);
        return compareDates !== 0 ? compareDates : compareDisplayNames(a, b);
    };

    const sortIfNeeded = <T>(arr: T[], compareFn: (a: T, b: T) => number): T[] => (arr.length < 2 ? arr : arr.sort(compareFn));

    // Sort each group of reports accordingly
    const sortedPinnedAndGBRReports = sortIfNeeded(pinnedAndGBRReports, compareDisplayNames);
    const sortedErrorReports = sortIfNeeded(errorReports, compareDisplayNames);
    const sortedDraftReports = sortIfNeeded(draftReports, compareDisplayNames);

    let sortedNonArchivedReports: MiniReport[];
    let sortedArchivedReports: MiniReport[];

    if (isInDefaultMode) {
        sortedNonArchivedReports = sortIfNeeded(nonArchivedReports, compareNonArchivedDefault);
        sortedArchivedReports = sortIfNeeded(archivedReports, compareDatesDesc);
    } else {
        sortedNonArchivedReports = sortIfNeeded(nonArchivedReports, compareDisplayNames);
        sortedArchivedReports = sortIfNeeded(archivedReports, compareDisplayNames);
    }

    return {
        pinnedAndGBRReports: sortedPinnedAndGBRReports,
        errorReports: sortedErrorReports,
        draftReports: sortedDraftReports,
        nonArchivedReports: sortedNonArchivedReports,
        archivedReports: sortedArchivedReports,
    };
}

/**
 * Combines sorted report categories and extracts report IDs
 */
function combineReportCategories(
    pinnedAndGBRReports: MiniReport[],
    errorReports: MiniReport[],
    draftReports: MiniReport[],
    nonArchivedReports: MiniReport[],
    archivedReports: MiniReport[],
): string[] {
    const result: string[] = [];
    const groups = [pinnedAndGBRReports, errorReports, draftReports, nonArchivedReports, archivedReports];
    for (const group of groups) {
        for (const report of group) {
            if (report?.reportID) {
                result.push(report.reportID);
            }
        }
    }
    return result;
}

/**
 * @returns An array of reportIDs sorted in the proper order
 */
function sortReportsToDisplayInLHN(
    reportsToDisplay: ReportsToDisplayInLHN,
    priorityMode: OnyxEntry<PriorityMode>,
    localeCompare: LocaleContextProps['localeCompare'],
    reportsDrafts: Record<string, boolean> | undefined,
    archivedReportIDs: Set<string> | undefined,
    reportAttributes: ReportAttributesDerivedValue['reports'] | undefined,
): string[] {
    const isInFocusMode = priorityMode === CONST.PRIORITY_MODE.GSD;
    const isInDefaultMode = !isInFocusMode;
    // The LHN is split into five distinct groups, and each group is sorted a little differently. The groups will ALWAYS be in this order:
    // 1. Pinned/GBR - Always sorted by reportDisplayName
    // 2. Error reports - Always sorted by reportDisplayName
    // 3. Drafts - Always sorted by reportDisplayName
    // 4. Non-archived reports and settled IOUs
    //      - Sorted by lastVisibleActionCreated in default (most recent) view mode
    //      - Sorted by reportDisplayName in GSD (focus) view mode
    // 5. Archived reports
    //      - Sorted by lastVisibleActionCreated in default (most recent) view mode
    //      - Sorted by reportDisplayName in GSD (focus) view mode

    // Step 1: Categorize reports
    const categories = categorizeReportsForLHN(reportsToDisplay, reportsDrafts, reportAttributes, archivedReportIDs);

    // Step 2: Sort each category
    const sortedCategories = sortCategorizedReports(categories, isInDefaultMode, localeCompare);

    // Step 3: Combine and extract IDs
    const result = combineReportCategories(
        sortedCategories.pinnedAndGBRReports,
        sortedCategories.errorReports,
        sortedCategories.draftReports,
        sortedCategories.nonArchivedReports,
        sortedCategories.archivedReports,
    );

    return result;
}

type ReasonAndReportActionThatHasRedBrickRoad = {
    reason: ValueOf<typeof CONST.RBR_REASONS>;
    reportAction?: OnyxEntry<ReportAction>;
};

type GetReasonAndReportActionThatHasRedBrickRoadParams = {
    report: Report;
    policy: OnyxEntry<Policy>;
    chatReport: OnyxEntry<Report>;
    reportActions: OnyxEntry<ReportActions>;
    hasViolations: boolean;
    reportErrors: Errors;
    transactions: OnyxCollection<Transaction>;
    isOffline: boolean;
    currentUserAccountID: number;
    transactionViolations?: OnyxCollection<TransactionViolation[]>;
    isReportArchived?: boolean;
    reports?: OnyxCollection<Report>;
};

function getReasonAndReportActionThatHasRedBrickRoad({
    report,
    policy,
    chatReport,
    reportActions,
    hasViolations,
    reportErrors,
    transactions,
    isOffline,
    currentUserAccountID,
    transactionViolations,
    isReportArchived = false,
    reports,
}: GetReasonAndReportActionThatHasRedBrickRoadParams): ReasonAndReportActionThatHasRedBrickRoad | null {
    if (isReportArchived) {
        return null;
    }

    const violatingReportID = getViolatingReportIDForRBRInLHN(report, transactionViolations, policy);
    if (violatingReportID) {
        const reportPreviewAction = Object.values(reportActions ?? {}).find((action) => getIOUReportIDFromReportActionPreview(action) === violatingReportID);
        return {
            reason: CONST.RBR_REASONS.HAS_TRANSACTION_THREAD_VIOLATIONS,
            reportAction: reportPreviewAction,
        };
    }

    const hasErrors = Object.keys(reportErrors).length !== 0;

    if (hasErrors) {
        // This scans every action of the report and runs for every report, so only do it for the few reports that have errors.
        const {reportAction} = getAllReportActionsErrorsAndReportActionThatRequiresAttention(report, reportActions, transactions, currentUserAccountID, isReportArchived, reports);
        return {
            reason: CONST.RBR_REASONS.HAS_ERRORS,
            reportAction,
        };
    }

    if (hasViolations) {
        return {
            reason: CONST.RBR_REASONS.HAS_VIOLATIONS,
        };
    }

    return getReceiptUploadErrorReason(report, chatReport, reportActions, transactions, isOffline);
}

/**
 * Gets all the data necessary for rendering an OptionRowLHN component
 */
function getOptionData({
    report,
    reportAttributes,
    oneTransactionThreadReport,
    reportNameValuePairs,
    billProcessorAccountID,
    billParticipant,
    isParentInvoiceLinkedToBill,
    personalDetails,
    policy,
    parentReportAction,
    conciergeReportID,
    invoiceReceiverPolicy,
    lastMessageTextFromReport: lastMessageTextFromReportProp,
    card,
    lastAction,
    lastOriginalAction,
    translate,
    dateFnsLocale,
    convertToDisplayString,
    convertToDisplayStringWithoutCurrency,
    localeCompare,
    isReportArchived,
    lastActionReport,
    movedFromReport,
    movedToReport,
    currentUserAccountID,
    visibleReportActionsData,
    reportAttributesDerived,
    policyTags,
    currentUserLogin,
    isTrackIntentUser,
    formatPhoneNumber,
    rules,
    bankAccountList,
    reportMetadata: reportMetadataParam,
    hasPendingJoinRequest,
    lastActionTransaction,
    accountIDToName,
}: {
    report: OnyxEntry<Report>;
    oneTransactionThreadReport: OnyxEntry<Report>;
    reportNameValuePairs: OnyxEntry<ReportNameValuePairs>;
    billProcessorAccountID?: number;
    billParticipant?: BillPayHistoryParticipantInfo;
    isParentInvoiceLinkedToBill?: boolean;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    policy: OnyxEntry<Policy>;
    parentReportAction: OnyxEntry<ReportAction> | undefined;
    conciergeReportID: string | undefined;
    invoiceReceiverPolicy: OnyxEntry<Policy>;
    lastMessageTextFromReport?: string;
    reportAttributes: OnyxEntry<ReportAttributes>;
    card: Card | undefined;
    lastAction: ReportAction | undefined;
    lastOriginalAction: OnyxEntry<ReportAction>;
    translate: LocalizedTranslate;
    dateFnsLocale: DateFnsLocale | undefined;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'];
    localeCompare: LocaleContextProps['localeCompare'];
    isReportArchived: boolean | undefined;
    lastActionReport: OnyxEntry<Report>;
    movedFromReport?: OnyxEntry<Report>;
    movedToReport?: OnyxEntry<Report>;
    currentUserAccountID: number;
    visibleReportActionsData?: VisibleReportActions;
    reportAttributesDerived?: ReportNamesDerivedValue;
    policyTags?: OnyxEntry<PolicyTagLists>;
    currentUserLogin: string;
    isTrackIntentUser?: boolean;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    rules: OnyxCollection<Rule>;

    /** The current user's bank accounts, used to name the account a report was paid with in the preview. */
    bankAccountList?: OnyxEntry<BankAccountList>;

    /** The report's metadata. Pass it from a subscription so a memoized caller doesn't read an outdated module-level copy. */
    reportMetadata?: OnyxEntry<ReportMetadata>;

    /** Whether the report has a pending join request. Pass it from a subscription for the same reason as `reportMetadata`. */
    hasPendingJoinRequest?: boolean;

    /** The transaction of `lastAction`. Pass it from a subscription for the same reason as `reportMetadata`. */
    lastActionTransaction?: OnyxEntry<Transaction>;

    /** Resolves the names of users mentioned in the workspace description shown as a policy expense chat's welcome message. */
    accountIDToName?: Record<string, string>;
}): OptionData | undefined {
    // When a user signs out, Onyx is cleared. Due to the lazy rendering with a virtual list, it's possible for
    // this method to be called after the Onyx data has been cleared out. In that case, it's fine to do
    // a null check here and return early.
    if (!report || !personalDetails) {
        return;
    }

    const result: OptionData = {
        text: '',
        alternateText: undefined,
        allReportErrors: reportAttributes?.reportErrors,
        brickRoadIndicator: null,
        tooltipText: null,
        subtitle: undefined,
        login: undefined,
        accountID: undefined,
        reportID: '',
        phoneNumber: undefined,
        isUnread: null,
        isUnreadWithMention: null,
        hasDraftComment: false,
        keyForList: '',
        searchText: undefined,
        isPinned: false,
        hasOutstandingChildRequest: false,
        hasOutstandingChildTask: false,
        hasParentAccess: undefined,
        isIOUReportOwner: null,
        isChatRoom: false,
        private_isArchived: undefined,
        shouldShowSubscript: false,
        isPolicyExpenseChat: false,
        isMoneyRequestReport: false,
        isExpenseRequest: false,
        isWaitingOnBankAccount: false,
        isAllowedToComment: true,
        isDeletedParentAction: false,
        isConciergeChat: false,
    };
    const reportMetadata = reportMetadataParam ?? getReportMetadata(report?.reportID);
    const participantAccountIDs = getParticipantsAccountIDsForDisplay(report, undefined);
    const participantAccountIDsExcludeCurrentUser = excludeParticipantsForDisplay(participantAccountIDs, report.participants ?? {}, reportMetadata, {shouldExcludeCurrentUser: true});
    const participantPersonalDetailListExcludeCurrentUser = Object.values(getPersonalDetailsForAccountIDs(participantAccountIDsExcludeCurrentUser, personalDetails));

    const visibleParticipantAccountIDs = excludeParticipantsForDisplay(participantAccountIDs, report.participants ?? {}, reportMetadata, {shouldExcludeHidden: true});

    const participantPersonalDetailList = Object.values(getPersonalDetailsForAccountIDs(participantAccountIDs, personalDetails));
    const personalDetail = participantPersonalDetailList.at(0);

    result.isThread = isChatThread(report);
    result.isChatRoom = isChatRoom(report);
    result.isTaskReport = isTaskReport(report);
    result.isInvoiceReport = isInvoiceReport(report);
    result.parentReportAction = parentReportAction;
    result.private_isArchived = !!reportNameValuePairs?.private_isArchived;
    result.isPolicyExpenseChat = isPolicyExpenseChat(report);
    result.isExpenseRequest = isExpenseRequest(report);
    result.isMoneyRequestReport = isMoneyRequestReport(report);
    const rawShouldShowSubscript = shouldReportShowSubscript(report, isReportArchived);
    const isWorkspaceExpenseRequest = isExpenseRequest(report) && !!policy && policy.type !== CONST.POLICY.TYPE.PERSONAL;
    const threadSuppression = isChatThread(report) && !isTripRoom(report) && !isWorkspaceExpenseRequest;
    result.shouldShowSubscript = rawShouldShowSubscript && !threadSuppression;
    result.pendingAction = report.pendingFields?.addWorkspaceRoom ?? report.pendingFields?.createChat;
    result.brickRoadIndicator = reportAttributes?.brickRoadStatus;
    result.actionBadge = reportAttributes?.actionBadge;
    result.actionTargetReportActionID = reportAttributes?.actionTargetReportActionID;
    result.ownerAccountID = report.ownerAccountID;
    result.managerID = report.managerID;
    result.reportID = report.reportID;
    result.chatReportID = report.chatReportID;
    result.policyID = report.policyID;
    result.stateNum = report.stateNum;
    result.statusNum = report.statusNum;
    // isUnread() gates on isEmptyReport, so a chat whose only visible message was deleted is already excluded here.
    result.isUnread = isUnread(report, oneTransactionThreadReport, isReportArchived, reportAttributes?.isEmpty);
    result.isUnreadWithMention = isUnreadWithMention(report);
    result.isPinned = report.isPinned;
    result.iouReportID = report.iouReportID;
    result.keyForList = String(report.reportID);
    result.hasOutstandingChildRequest = report.hasOutstandingChildRequest;
    result.parentReportID = report.parentReportID;
    result.parentReportActionID = report.parentReportActionID;
    result.isWaitingOnBankAccount = report.isWaitingOnBankAccount;
    result.notificationPreference = getReportNotificationPreference(report);
    result.isAllowedToComment = canUserPerformWriteActionUtil(report, isReportArchived);
    result.chatType = report.chatType;
    result.isDeletedParentAction = report.isDeletedParentAction;
    result.isSelfDM = isSelfDM(report);
    result.tooltipText = getReportParticipantsTitle(visibleParticipantAccountIDs);
    result.hasOutstandingChildTask = report.hasOutstandingChildTask;
    result.hasParentAccess = report.hasParentAccess;
    result.isConciergeChat = isConciergeChatReport(report, conciergeReportID);
    result.isConciergeThread = isChatThread(report) && !!conciergeReportID && report.parentReportID === conciergeReportID;
    result.participants = report.participants;

    const isExpense = isExpenseOrBillReport(report);
    const hasMultipleParticipants = participantPersonalDetailList.length > 1 || result.isChatRoom || result.isPolicyExpenseChat || isExpense;
    const subtitle = getChatRoomSubtitle(report, policy, conciergeReportID, translate, undefined, isReportArchived);

    const status = personalDetail?.status ?? '';

    const isOneOnOneChatReport = isOneOnOneChat(report);
    result.isOneOnOneChat = isOneOnOneChatReport;

    // For 1:1 DMs, add the other participant's selected timezone
    if (isOneOnOneChatReport) {
        const recipientPersonalDetail = participantPersonalDetailListExcludeCurrentUser.at(0);
        result.timezone = recipientPersonalDetail?.timezone;
    }

    // We only create tooltips for the first 10 users or so since some reports have hundreds of users, causing performance to degrade.
    const displayNamesWithTooltips = getDisplayNamesWithTooltips(
        (participantPersonalDetailList || []).slice(0, 10),
        hasMultipleParticipants,
        localeCompare,
        formatPhoneNumber,
        translate,
        undefined,
        isSelfDM(report),
    );

    result.alternateText = getReportAlternateText({
        billProcessorAccountID,
        billParticipant,
        report,
        lastAction,
        lastActionReport,
        movedFromReport,
        movedToReport,
        card,
        lastMessageTextFromReport: lastMessageTextFromReportProp,
        personalDetails,
        policy,
        invoiceReceiverPolicy,
        reportMetadata,
        participantPersonalDetailListExcludeCurrentUser,
        policyTags,
        isReportArchived,
        privateIsArchived: !!reportNameValuePairs?.private_isArchived,
        conciergeReportID,
        reportAttributesDerived,
        visibleReportActionsData,
        oneTransactionThreadReportID: reportAttributes?.oneTransactionThreadReportID,
        lastOriginalAction,
        currentUserAccountID,
        currentUserLogin,
        isTrackIntentUser,
        translate,
        localeCompare,
        formatPhoneNumber,
        dateFnsLocale,
        convertToDisplayString,
        convertToDisplayStringWithoutCurrency,
        rules,
        bankAccountList,
        lastActionTransaction,
        accountIDToName,
    });

    result.isIOUReportOwner = isIOUOwnedByCurrentUser(result as Report);

    if (isJoinRequestInAdminRoom(report, currentUserLogin, hasPendingJoinRequest)) {
        result.isUnread = true;
    }

    if (!hasMultipleParticipants) {
        result.accountID = personalDetail?.accountID ?? CONST.DEFAULT_NUMBER_ID;
        result.login = personalDetail?.login ?? '';
        result.phoneNumber = personalDetail?.phoneNumber ?? '';
    }

    const reportName = getReportName(report, report?.reportID ? reportAttributesDerived?.[report.reportID]?.reportName : undefined);

    if (reportName !== CONST.REPORT.DEFAULT_REPORT_NAME) {
        loggedChatReportIDs.delete(report.reportID);
    } else if (!loggedChatReportIDs.has(report.reportID) && shouldUseFullTitleForOption(result)) {
        const derivedEntry = reportAttributesDerived?.[report.reportID];
        loggedChatReportIDs.add(report.reportID);
        Log.info('[ChatReportLHN] Default report name is shown in LHN', false, {
            reportID: report.reportID,
            chatType: report.chatType,
            rawReportName: report.reportName,
            hasDerivedEntry: !!derivedEntry,
            derivedReportName: derivedEntry?.reportName,
        });
    }

    result.text = reportName;
    result.subtitle = subtitle;
    result.participantsList = participantPersonalDetailList;

    const reportIcons = getIcons({
        report,
        formatPhoneNumber,
        translate,
        personalDetails,
        defaultIcon: personalDetail?.avatar,
        defaultName: personalDetail?.login,
        defaultAccountID: personalDetail?.accountID ?? CONST.DEFAULT_NUMBER_ID,
        policy,
        invoiceReceiverPolicy,
        isReportArchived,
        pendingDeleteMemberAccountIDs: getPendingDeleteMemberAccountIDs(reportMetadata?.pendingChatMembers),
        conciergeReportID,
        parentReportAction,
        isParentInvoiceLinkedToBill,
    });

    // IOU icon trimming (single vs diagonal) is handled at the component level
    // using useReportPreviewSenderID which has access to transaction attendee data.
    // INVOICE is also exempt — B2B invoices show two workspace icons as diagonal.
    if (!result.shouldShowSubscript && report.type !== CONST.REPORT.TYPE.IOU && report.type !== CONST.REPORT.TYPE.INVOICE && reportIcons.length > 1) {
        const firstIcon = reportIcons.at(0);
        result.icons = firstIcon ? [firstIcon] : [];
    } else {
        result.icons = reportIcons;
    }

    result.displayNamesWithTooltips = displayNamesWithTooltips;

    if (status) {
        result.status = status;
    }
    result.type = report.type;

    return result;
}

/**
 * Whether a report should appear in the "Unread" Inbox tab: it has unread messages and is not muted.
 * Computed once while building the LHN report set (which is cached/incremental) so the tab filter only reads a flag.
 */
function getIsUnreadReportForInboxTab(report: Report, oneTransactionThreadReport: OnyxEntry<Report>, isReportArchived: boolean, derivedIsEmptyReport: boolean | undefined): boolean {
    // isUnread() gates on isEmptyReport, so a chat whose only visible message was deleted never reaches this tab.
    // Comments on a single-expense report land on its hidden transaction thread, so the thread decides if the report is unread too.
    // The muted check comes first because it only reads the report, while isUnread can read the report's actions.
    return getReportNotificationPreference(report) !== CONST.REPORT.NOTIFICATION_PREFERENCE.MUTE && isUnread(report, oneTransactionThreadReport, isReportArchived, derivedIsEmptyReport);
}

/** Gets the transaction thread of a single-expense report, which the LHN hides in favor of the report itself. */
function getOneTransactionThreadReportForLHN(report: Report, reports: OnyxCollection<Report>, reportAttributes: ReportAttributesDerivedValue['reports'] | undefined): OnyxEntry<Report> {
    const oneTransactionThreadReportID = reportAttributes?.[report.reportID]?.oneTransactionThreadReportID;
    if (!oneTransactionThreadReportID) {
        return undefined;
    }
    return reports?.[`${ONYXKEYS.COLLECTION.REPORT}${oneTransactionThreadReportID}`];
}

/** Whether a report belongs in the "To-do" Inbox tab: it has an outstanding GBR (requiresAttention) or RBR (errors). */
function getIsTodoReportForInboxTab(report: ReportsToDisplayInLHN[string]): boolean {
    return !!report.requiresAttention || !!report.hasErrorsOtherThanFailedReceipt;
}

/**
 * Filters the already-ordered LHN report IDs down to the ones that belong to the active Inbox tab.
 * The "All" tab returns everything (and still honors Most Recent / Focus mode upstream); the other
 * tabs narrow that same set to reports requiring action (To-do) or with unread messages (Unread).
 */
function filterReportsForInboxTab(reportIDs: string[], reportsToDisplay: ReportsToDisplayInLHN, activeTab: ValueOf<typeof CONST.INBOX_TAB>): string[] {
    if (activeTab === CONST.INBOX_TAB.ALL) {
        return reportIDs;
    }

    return reportIDs.filter((reportID) => {
        const report = reportsToDisplay[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        if (!report) {
            return false;
        }

        switch (activeTab) {
            case CONST.INBOX_TAB.TODO:
                return getIsTodoReportForInboxTab(report);
            case CONST.INBOX_TAB.UNREAD:
                return !!report.isUnreadReport;
            default:
                return true;
        }
    });
}

/**
 * Whether an unread LHN report counts toward the "Mark all as read" tooltip. The current user must be a participant who
 * gets notified about the report, and its newest message must have a valid date older than the stale cutoff.
 */
function isStaleUnreadReportForInboxTab(report: ReportsToDisplayInLHN[string], staleUnreadTime: string, currentUserAccountID: number): boolean {
    const lastVisibleActionCreated = report.lastVisibleActionCreatedForInboxTab ?? report.lastVisibleActionCreated;

    if (!lastVisibleActionCreated || lastVisibleActionCreated >= staleUnreadTime) {
        return false;
    }

    // A zero date such as 0000-00-00 sorts before every real timestamp, so it looks older than the cutoff without being a real message time.
    if (!isValid(new Date(lastVisibleActionCreated))) {
        return false;
    }

    // A report the user can open without being a participant (for example from Search) has no lastReadTime for them,
    // so isUnread treats it as unread. With no participant entry, its notification preference resolves to hidden.
    return getReportNotificationPreference(report, currentUserAccountID) !== CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN;
}

/**
 * Summarizes the ordered reports for the Inbox tab row: how many fall into the To-do and Unread tabs (for the count
 * badge shown on each), and whether any unread report the user participates in has a newest message older than
 * CONST.INBOX_TAB_STALE_UNREAD_MONTHS.
 */
function getInboxTabSummary(
    reportIDs: string[],
    reportsToDisplay: ReportsToDisplayInLHN,
    currentUserAccountID: number,
): {counts: Record<typeof CONST.INBOX_TAB.TODO | typeof CONST.INBOX_TAB.UNREAD, number>; hasStaleUnreadReport: boolean} {
    const staleUnreadTime = DateUtils.getDBTime(subMonths(startOfDay(new Date()), CONST.INBOX_TAB_STALE_UNREAD_MONTHS).valueOf());
    let todoCount = 0;
    let unreadCount = 0;
    let hasStaleUnreadReport = false;

    for (const reportID of reportIDs) {
        const report = reportsToDisplay[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        if (!report) {
            continue;
        }
        if (getIsTodoReportForInboxTab(report)) {
            todoCount++;
        }
        if (report.isUnreadReport) {
            unreadCount++;
            hasStaleUnreadReport = hasStaleUnreadReport || isStaleUnreadReportForInboxTab(report, staleUnreadTime, currentUserAccountID);
        }
    }

    return {
        counts: {
            [CONST.INBOX_TAB.TODO]: todoCount,
            [CONST.INBOX_TAB.UNREAD]: unreadCount,
        },
        hasStaleUnreadReport,
    };
}

export {getLHNUnreadState};

// Exported for unit testing only. Do not use directly in production code.
export {
    categorizeReportsForLHN as _categorizeReportsForLHN,
    sortCategorizedReports as _sortCategorizedReports,
    combineReportCategories as _combineReportCategories,
    buildSortKey as _buildSortKey,
};

export default {
    getOptionData,
    sortReportsToDisplayInLHN,
    getWelcomeMessage,
    getReasonAndReportActionThatHasRedBrickRoad,
    getReportsToDisplayInLHN,
    updateReportsToDisplayInLHN,
    shouldDisplayReportInLHN,
    filterReportsForInboxTab,
    getInboxTabSummary,
};
