import useNavigateToTransactionThread from '@hooks/useNavigateToTransactionThread';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';

import {CAROUSEL_SOURCE, setActiveTransactionIDs} from '@libs/actions/TransactionThreadNavigation';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {getSubmitterUnfixableViolationNames, isOneTransactionReport, isReportEligibleForViolationFix} from '@libs/ReportUtils';
import {getVisibleTransactionViolations} from '@libs/TransactionUtils';

import getHomeReportIndex from '@pages/home/getHomeReportIndex';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, Report, Session, Transaction} from '@src/types/onyx';
import type TransactionViolations from '@src/types/onyx/TransactionViolation';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import {forwardedSinceLastSubmitReportIDsSelector} from '@selectors/ReportAction';
import noop from 'lodash/noop';
import {useState} from 'react';

type ReviewFlaggedExpenses = {
    /** Number of flagged expenses awaiting review, used to decide whether to render the review row */
    count: number;

    /**
     * Opens the first flagged expense's transaction thread, with every flagged expense in the review carousel. In the
     * expense view a single-expense report shows its expense, so that report opens instead when it is the only flagged
     * expense or the layout is wide (see the handler for why).
     */
    reviewExpenses: () => void;
};

/** A transaction that should surface in the "Review X expenses" row, paired with its parent report. */
type FlaggedExpense = {
    transactionID: string;
    /** ID of the parent expense report */
    reportID: string;
};

// True when the current user owns this expense report and its state still lets them fix violations.
// Pass currentUserAccountID as `session?.accountID ?? DEFAULT_NUMBER_ID` so ownership fails closed before login.
function isCurrentUserReportEligibleForViolationFix(
    report: Report | null | undefined,
    policy: OnyxEntry<Policy>,
    currentUserAccountID: number,
    hasBeenForwardedSinceLastSubmit?: boolean,
): boolean {
    if (!report) {
        return false;
    }
    if (report.type !== CONST.REPORT.TYPE.EXPENSE) {
        return false;
    }
    if (report.ownerAccountID !== currentUserAccountID) {
        return false;
    }
    return isReportEligibleForViolationFix(report, policy, hasBeenForwardedSinceLastSubmit);
}

// True when a violation should show in "Review expenses".
function hasReviewableViolation(violations: TransactionViolations | null | undefined, report: OnyxEntry<Report>): boolean {
    if (!violations || violations.length === 0) {
        return false;
    }

    const {excludedViolations, excludedNotices} = getSubmitterUnfixableViolationNames(report);

    return violations.some((violation) => {
        if (!violation) {
            return false;
        }
        if (violation.showInReview === false) {
            return false;
        }
        if (violation.name === CONST.REPORT_VIOLATIONS.FIELD_REQUIRED) {
            return false;
        }
        if (excludedViolations.includes(violation.name)) {
            return false;
        }
        if (violation.type === CONST.VIOLATION_TYPES.NOTICE || violation.type === CONST.VIOLATION_TYPES.WARNING) {
            if (violation.type === CONST.VIOLATION_TYPES.NOTICE && excludedNotices.includes(violation.name)) {
                return false;
            }
            return violation.showInReview === true;
        }
        return true;
    });
}

/** The current user's open or processing expense reports, a superset of the reports `getFlaggedExpenses` accepts. */
function pickOwnExpenseReports(allReports: OnyxCollection<Report>, currentUserAccountID: number): OnyxCollection<Report> {
    const ownExpenseReports: OnyxCollection<Report> = {};
    for (const key of getHomeReportIndex(allReports, currentUserAccountID).ownOpenExpenseReportKeys) {
        ownExpenseReports[key] = allReports?.[key];
    }
    return ownExpenseReports;
}

function pickTransactionsOnReports(allTransactions: OnyxCollection<Transaction>, reports: OnyxCollection<Report>): OnyxCollection<Transaction> {
    const transactions: OnyxCollection<Transaction> = {};
    if (isEmptyObject(reports)) {
        return transactions;
    }
    // Object.keys allocates one array, where Object.entries allocates one per transaction on every transaction write.
    for (const key of Object.keys(allTransactions ?? {})) {
        const transaction = allTransactions?.[key];
        if (transaction?.reportID && reports?.[`${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}`]) {
            transactions[key] = transaction;
        }
    }
    return transactions;
}

function pickViolationsForTransactions(allTransactionViolations: OnyxCollection<TransactionViolations>, transactions: OnyxCollection<Transaction>): OnyxCollection<TransactionViolations> {
    const violations: OnyxCollection<TransactionViolations> = {};
    for (const transaction of Object.values(transactions ?? {})) {
        const key = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction?.transactionID}` as const;
        const transactionViolations = allTransactionViolations?.[key];
        if (transactionViolations) {
            violations[key] = transactionViolations;
        }
    }
    return violations;
}

// Scans the current user's still-fixable expense reports for transactions with a reviewable violation.
function getFlaggedExpenses(
    allReports: OnyxCollection<Report>,
    allTransactions: OnyxCollection<Transaction>,
    allTransactionViolations: OnyxCollection<TransactionViolations>,
    allPolicies: OnyxCollection<Policy>,
    session: OnyxEntry<Session>,
    forwardedSinceLastSubmitReportIDs?: Record<string, true>,
): FlaggedExpense[] {
    if (!allReports || !allTransactions) {
        return [];
    }

    const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const currentUserEmail = session?.email ?? '';
    const flaggedExpenses: FlaggedExpense[] = [];

    for (const transactionKey of Object.keys(allTransactions)) {
        const transaction = allTransactions[transactionKey];
        if (!transaction?.transactionID || !transaction.reportID) {
            continue;
        }

        const report = allReports[`${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}`];
        const policy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`];
        const hasBeenForwardedSinceLastSubmit = forwardedSinceLastSubmitReportIDs ? !!forwardedSinceLastSubmitReportIDs[transaction.reportID] : undefined;
        if (!isCurrentUserReportEligibleForViolationFix(report, policy, currentUserAccountID, hasBeenForwardedSinceLastSubmit)) {
            continue;
        }

        const violations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`];
        if (!violations || violations.length === 0) {
            continue;
        }

        // The report is owned by the current user, so the owner login is currentUserEmail.
        const visibleViolations = getVisibleTransactionViolations(transaction, violations, currentUserEmail, currentUserAccountID, report, currentUserEmail, policy);
        if (!hasReviewableViolation(visibleViolations, report)) {
            continue;
        }

        flaggedExpenses.push({transactionID: transaction.transactionID, reportID: transaction.reportID});
    }

    return flaggedExpenses;
}

/**
 * Powers the "Review X expenses" row: scans the current user's OPEN expense reports for flagged transactions
 * and exposes a handler that opens the first one's transaction thread (single-expense RHP + review carousel).
 *
 * The selectors narrow the collections on every write, so writes to other reports and expenses don't re-render.
 * `useIsFocused()` gates the transaction scan and the flagged-expense scan: while the screen is blurred both are
 * skipped and the row keeps its last count.
 */
function useReviewFlaggedExpenses(): ReviewFlaggedExpenses {
    const isFocused = useIsFocused();
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    // Narrowed to what the scan can accept, so writes to other reports and expenses don't re-render Home.
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: (reports: OnyxCollection<Report>) => pickOwnExpenseReports(reports, currentUserAccountID)});
    const [allTransactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION, {
        selector: (transactions: OnyxCollection<Transaction>) => (isFocused ? pickTransactionsOnReports(transactions, allReports) : undefined),
    });
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, {
        selector: (violations: OnyxCollection<TransactionViolations>) => pickViolationsForTransactions(violations, allTransactions),
    });
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    // Catches a forward that lands via REPORT_ACTIONS alone, with no report write to trigger a re-render.
    const [forwardedSinceLastSubmitReportIDs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {selector: forwardedSinceLastSubmitReportIDsSelector});

    const flaggedExpenses = isFocused ? getFlaggedExpenses(allReports, allTransactions, allTransactionViolations, allPolicies, session, forwardedSinceLastSubmitReportIDs) : undefined;

    // Retain the count across blur via "adjust state during render". It's a primitive, so this guard can't loop
    // and doesn't depend on the scan being referentially stable.
    const [count, setCount] = useState(0);
    if (flaggedExpenses && flaggedExpenses.length !== count) {
        setCount(flaggedExpenses.length);
    }

    // First flagged expense's report actions, for the navigation hook. Resolved only while focused.
    const firstReportID = flaggedExpenses?.at(0)?.reportID;
    const [firstFlaggedReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(firstReportID)}`);

    const navigateToTransactionThread = useNavigateToTransactionThread();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();

    // While blurred the row isn't pressable and the scan result is undefined, so expose a stable no-op
    // instead of a fresh closure. The Onyx collection subscriptions keep firing on background writes while blurred;
    // returning `noop` keeps `reviewExpenses` referentially stable so consumers don't re-render until refocus.
    const reviewExpenses = isFocused
        ? () => {
              // The row is only pressable while focused, so the live scan result is available here.
              const firstFlaggedExpense = flaggedExpenses?.at(0);
              if (!flaggedExpenses || !firstFlaggedExpense) {
                  return;
              }
              const firstFlaggedReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${firstFlaggedExpense.reportID}`];
              const firstFlaggedTransaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${firstFlaggedExpense.transactionID}`];

              const siblingTransactionIDs = flaggedExpenses.map((flaggedExpense) => flaggedExpense.transactionID);

              // A single-expense report shows its expense only in the expense view. In the table view it shows the expense
              // as a row, but this to-do is for fixing the expense, so it opens the expense whatever view the user chose.
              if (!shouldUseSingleExpenseTableView && isOneTransactionReport(firstFlaggedReport) && (flaggedExpenses.length === 1 || !shouldUseNarrowLayout)) {
                  // A lone flagged expense has nothing to page between, so it skips seeding the carousel entirely.
                  const shouldSeedCarousel = flaggedExpenses.length > 1;
                  const openReport = () =>
                      Navigation.navigate(
                          shouldUseNarrowLayout
                              ? ROUTES.REPORT_WITH_ID.getRoute(firstFlaggedExpense.reportID, undefined, undefined, ROUTES.HOME)
                              : ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: firstFlaggedExpense.reportID, backTo: ROUTES.HOME}),
                      );

                  if (!shouldSeedCarousel) {
                      openReport();
                      return;
                  }
                  setActiveTransactionIDs(siblingTransactionIDs, {source: CAROUSEL_SOURCE.homeReviewFlagged}).then(openReport);
                  return;
              }

              navigateToTransactionThread({
                  transactionID: firstFlaggedExpense.transactionID,
                  reportActions: Object.values(firstFlaggedReportActions ?? {}),
                  report: firstFlaggedReport,
                  transaction: firstFlaggedTransaction,
                  siblingTransactionIDs,
                  carouselSource: CAROUSEL_SOURCE.homeReviewFlagged,
                  backTo: ROUTES.HOME,
              });
          }
        : noop;

    return {count, reviewExpenses};
}

export default useReviewFlaggedExpenses;
export {getFlaggedExpenses};
