import useNavigateToTransactionThread from '@hooks/useNavigateToTransactionThread';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {CAROUSEL_SOURCE, setActiveTransactionIDs} from '@libs/actions/TransactionThreadNavigation';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {getDistanceRateCustomUnitRate, getPolicyForDistanceRateID} from '@libs/PolicyUtils';
import {getSubmitterUnfixableViolationNames, isOneTransactionReport, isReportEligibleForViolationFix} from '@libs/ReportUtils';
import startOpenViolationFixerSpan from '@libs/telemetry/startOpenViolationFixerSpan';
import {getVisibleTransactionViolations, isDistanceRequest} from '@libs/TransactionUtils';
import {syncCustomUnitOutOfPolicyViolation, syncCustomUnitRateOutOfDateRangeViolation} from '@libs/Violations/ViolationsUtils';

import getHomeReportIndex from '@pages/home/getHomeReportIndex';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, Report, ReportActions, Session, Transaction} from '@src/types/onyx';
import type TransactionViolations from '@src/types/onyx/TransactionViolation';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import {forwardedSinceLastSubmitReportIDsSelector} from '@selectors/ReportAction';
import {useState} from 'react';

type ReviewFlaggedExpenses = {
    /** Number of flagged expenses awaiting review, used to decide whether to render the review row */
    count: number;

    /**
     * Opens the violation fixer, which pages through the flagged expenses one card at a time. Without the violation
     * fixer beta it opens the first flagged expense with the rest in the review carousel instead.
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

/** The violations that should show in "Review expenses": the ones the submitter is asked to fix on this report. */
function getReviewableViolations(violations: TransactionViolations | null | undefined, report: OnyxEntry<Report>): TransactionViolations {
    if (!violations || violations.length === 0) {
        return [];
    }

    const {excludedViolations, excludedNotices} = getSubmitterUnfixableViolationNames(report);

    return violations.filter((violation) => {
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

/** The policy that owns a distance expense's rate when the expense's own policy doesn't have it, which is where the rate's violations are checked */
function getDistanceRateOriginalPolicy(transaction: OnyxEntry<Transaction>, policy: OnyxEntry<Policy>, allPolicies: OnyxCollection<Policy>): OnyxEntry<Policy> {
    const customUnitRateID = isDistanceRequest(transaction) ? transaction?.comment?.customUnit?.customUnitRateID : undefined;
    if (!customUnitRateID || getDistanceRateCustomUnitRate(policy, customUnitRateID)) {
        return undefined;
    }
    return getPolicyForDistanceRateID(customUnitRateID, allPolicies);
}

/**
 * The violations on one of the current user's expenses that the violation fixer asks them to review, in their stored
 * order. The distance rate violations are checked against the rate as the full expense checks them, since the server
 * doesn't recheck them when the rate changes on the workspace.
 */
function getSubmitterReviewableViolations(
    transaction: OnyxEntry<Transaction>,
    violations: TransactionViolations | null | undefined,
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    session: OnyxEntry<Session>,
    distanceRateOriginalPolicy: OnyxEntry<Policy>,
): TransactionViolations {
    const ratePolicy = distanceRateOriginalPolicy ?? policy;
    const syncedViolations = syncCustomUnitOutOfPolicyViolation(
        syncCustomUnitRateOutOfDateRangeViolation(violations ?? [], transaction, ratePolicy),
        transaction,
        ratePolicy,
        distanceRateOriginalPolicy,
    );
    if (syncedViolations.length === 0) {
        return [];
    }
    const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const currentUserEmail = session?.email ?? '';
    // The report is owned by the current user, so the owner login is currentUserEmail.
    const visibleViolations = getVisibleTransactionViolations(transaction, syncedViolations, currentUserEmail, currentUserAccountID, report, currentUserEmail, policy);
    return getReviewableViolations(visibleViolations, report);
}

/** Whether one of the current user's expenses has a violation the violation fixer asks them to review */
function hasReviewableViolations(
    transaction: OnyxEntry<Transaction>,
    violations: TransactionViolations | null | undefined,
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    session: OnyxEntry<Session>,
    allPolicies: OnyxCollection<Policy>,
): boolean {
    return getSubmitterReviewableViolations(transaction, violations, report, policy, session, getDistanceRateOriginalPolicy(transaction, policy, allPolicies)).length > 0;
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
        if (!hasReviewableViolations(transaction, violations, report, policy, session, allPolicies)) {
            continue;
        }

        flaggedExpenses.push({transactionID: transaction.transactionID, reportID: transaction.reportID});
    }

    return flaggedExpenses;
}

const ownExpenseReportsSelector = (isFocused: boolean, currentUserAccountID: number) => (reports: OnyxCollection<Report>) =>
    isFocused ? pickOwnExpenseReports(reports, currentUserAccountID) : undefined;

const transactionsOnReportsSelector = (isFocused: boolean, reports: OnyxCollection<Report>) => (transactions: OnyxCollection<Transaction>) =>
    isFocused ? pickTransactionsOnReports(transactions, reports) : undefined;

const violationsForTransactionsSelector = (transactions: OnyxCollection<Transaction>) => (violations: OnyxCollection<TransactionViolations>) =>
    pickViolationsForTransactions(violations, transactions);

const focusedForwardedSinceLastSubmitReportIDsSelector = (isFocused: boolean) => (reportActions: OnyxCollection<ReportActions>) =>
    isFocused ? forwardedSinceLastSubmitReportIDsSelector(reportActions) : undefined;

/**
 * Scans the current user's OPEN expense reports for flagged transactions. Home's row and the violation fixer both read
 * it, so the row's count and the fixer's queue always match.
 *
 * The selectors narrow the collections on every write, so writes to other reports and expenses don't re-render.
 * `isFocused` gates every selector and the flagged-expense scan: while the screen is blurred none of them run on a
 * write and the result is undefined. It is also undefined until Onyx has loaded its data, so an empty result always means
 * there is nothing to review.
 */
function useFlaggedExpenses(isFocused: boolean): FlaggedExpense[] | undefined {
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    // Narrowed to what the scan can accept, so writes to other reports and expenses don't re-render Home.
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: ownExpenseReportsSelector(isFocused, currentUserAccountID)});
    const [allTransactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION, {selector: transactionsOnReportsSelector(isFocused, allReports)});
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, {selector: violationsForTransactionsSelector(allTransactions)});
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    // Catches a forward that lands via REPORT_ACTIONS alone, with no report write to trigger a re-render.
    const [forwardedSinceLastSubmitReportIDs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {selector: focusedForwardedSinceLastSubmitReportIDsSelector(isFocused)});

    // While focused the reports selector always returns an object, so the reports are undefined only until Onyx has
    // loaded its data.
    if (!isFocused || !allReports) {
        return undefined;
    }
    return getFlaggedExpenses(allReports, allTransactions, allTransactionViolations, allPolicies, session, forwardedSinceLastSubmitReportIDs);
}

/**
 * Powers the "Review X expenses" row: counts the flagged expenses and exposes a handler that opens the violation fixer,
 * or the first flagged expense without the violation fixer beta. While Home is blurred the scan is skipped and the row
 * keeps its last count.
 */
function useReviewFlaggedExpenses(): ReviewFlaggedExpenses {
    const isFocused = useIsFocused();
    const flaggedExpenses = useFlaggedExpenses(isFocused);
    const {isBetaEnabled} = usePermissions();
    const isViolationFixerEnabled = isBetaEnabled(CONST.BETAS.VIOLATIONS_FIXER);

    // Retain the count across blur via "adjust state during render". It's a primitive, so this guard can't loop
    // and doesn't depend on the scan being referentially stable.
    const [count, setCount] = useState(0);
    if (flaggedExpenses && flaggedExpenses.length !== count) {
        setCount(flaggedExpenses.length);
    }

    // Only the carousel opens the first flagged expense itself, so only without the beta are its report, expense and
    // actions read.
    const firstFlaggedExpense = isViolationFixerEnabled ? undefined : flaggedExpenses?.at(0);
    const [firstFlaggedReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(firstFlaggedExpense?.reportID)}`);
    const [firstFlaggedTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(firstFlaggedExpense?.transactionID)}`);
    const [firstFlaggedReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(firstFlaggedExpense?.reportID)}`);
    const navigateToTransactionThread = useNavigateToTransactionThread();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    // The row is only pressable while focused, so the live scan result is available here.
    const openFlaggedExpensesInCarousel = () => {
        if (!flaggedExpenses || !firstFlaggedExpense) {
            return;
        }
        const siblingTransactionIDs = flaggedExpenses.map((flaggedExpense) => flaggedExpense.transactionID);

        if (isOneTransactionReport(firstFlaggedReport) && (flaggedExpenses.length === 1 || !shouldUseNarrowLayout)) {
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
    };

    const reviewExpenses = () => {
        if (!isViolationFixerEnabled) {
            openFlaggedExpensesInCarousel();
            return;
        }
        startOpenViolationFixerSpan();
        Navigation.navigate(ROUTES.VIOLATION_FIXER);
    };

    return {count, reviewExpenses};
}

export default useReviewFlaggedExpenses;
export {getFlaggedExpenses, getReviewableViolations, getSubmitterReviewableViolations, hasReviewableViolations, useFlaggedExpenses};
export type {FlaggedExpense};
