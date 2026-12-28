import {
    createTypeMenuSections,
    isApproveSuggestedByPolicies,
    omitAccountingWorkflowsMenuItems,
    omitFlatNavOnlyMenuItems,
    omitInsightsPageMenuItems,
    omitTravelApprovalMenuItems,
} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isTrackIntentUserSelector} from '@src/selectors/Onboarding';
import type {Policy, Session} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {defaultExpensifyCardSelector} from '@selectors/Card';
import {validTransactionDraftIDsSelector} from '@selectors/TransactionDraft';
import {useEffect, useState} from 'react';

import useBillSearchVisibility from './useBillSearchVisibility';
import useCardFeedsForDisplay from './useCardFeedsForDisplay';
import useCreateEmptyReportConfirmation from './useCreateEmptyReportConfirmation';
import useHasReportAwaitingApproval from './useHasReportAwaitingApproval';
import useMappedPolicies from './useMappedPolicies';
import useNetwork from './useNetwork';
import useNonPersonalAndWorkspaceCardList from './useNonPersonalAndWorkspaceCardList';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import useRejectedAndHeldSearchVisibility from './useRejectedAndHeldSearchVisibility';

// Keeps every field canSendInvoice reads, so the Invoices section agrees with useCanSendInvoice, which reads full policies.
const policyMapper = (policy: OnyxEntry<Policy>): OnyxEntry<Policy> =>
    policy && {
        id: policy.id,
        name: policy.name,
        type: policy.type,
        role: policy.role,
        owner: policy.owner,
        connections: policy.connections,
        outputCurrency: policy.outputCurrency,
        isJoinRequestPending: policy.isJoinRequestPending,
        pendingAction: policy.pendingAction,
        errors: policy.errors,
        reimburser: policy.reimburser,
        exporter: policy.exporter,
        approver: policy.approver,
        approvalMode: policy.approvalMode,
        employeeList: policy.employeeList,
        reimbursementChoice: policy.reimbursementChoice,
        areCompanyCardsEnabled: policy.areCompanyCardsEnabled,
        areExpensifyCardsEnabled: policy.areExpensifyCardsEnabled,
        achAccount: policy.achAccount,
        areCategoriesEnabled: policy.areCategoriesEnabled,
        areWorkflowsEnabled: policy.areWorkflowsEnabled,
        areRulesEnabled: policy.areRulesEnabled,
        travelSettings: policy.travelSettings,
        areInvoicesEnabled: policy.areInvoicesEnabled,
        archivedDate: policy.archivedDate,
    };

// The draft IDs are only used by an empty state button, which needs a focused screen. An unfocused consumer ignores draft
// writes, so starting a Create expense flow (which writes a draft) does not re-render a hidden tab.
const noDraftTransactionIDsSelector = (): string[] => [];

const currentUserLoginAndAccountIDSelector = (session: OnyxEntry<Session>) => ({
    email: session?.email,
    accountID: session?.accountID,
    authTokenType: session?.authTokenType,
});

/**
 * Get a list of all search groupings, along with their search items.
 *
 * `isScreenFocused` gates the reports-awaiting-approval watch, the bills watch, and the draft transaction IDs so an off-screen consumer stops
 * recomputing them. It defaults to `true` (always watch) for consumers rendered outside a navigator or where focus can't be tracked
 * reliably, so this hook never depends on a navigation context itself.
 *
 * `shouldStayIdleWhileUnfocused` also stops approval report writes from re-rendering an unfocused consumer, so the
 * "Needs approval" item may be missing until the screen is focused.
 *
 * `shouldWatchApprovalsWhileUnfocused` keeps "Needs approval" correct for an unfocused consumer that depends on it, and
 * `shouldWatchRejectedAndHeldWhileUnfocused` does the same for Rejected and Held. `shouldWatchBillsWhileUnfocused` keeps
 * the Bills watcher active while unfocused (for example during initial app load), otherwise Bills computes once on mount
 * and freezes while unfocused. The draft transaction IDs still follow `isScreenFocused` alone.
 */
const useSearchTypeMenuSections = (
    isScreenFocused = true,
    shouldStayIdleWhileUnfocused = false,
    shouldWatchApprovalsWhileUnfocused = false,
    shouldWatchRejectedAndHeldWhileUnfocused = false,
    shouldWatchBillsWhileUnfocused = false,
) => {
    const defaultExpensifyCard = useNonPersonalAndWorkspaceCardList(defaultExpensifyCardSelector);

    const {defaultCardFeed, cardFeedsByPolicy} = useCardFeedsForDisplay();

    const {isOffline} = useNetwork();
    const [allPolicies] = useMappedPolicies(policyMapper);
    const [currentUserLoginAndAccountID] = useOnyx(ONYXKEYS.SESSION, {selector: currentUserLoginAndAccountIDSelector});
    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);
    const [draftTransactionIDs] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT, {
        selector: isScreenFocused ? validTransactionDraftIDsSelector : noDraftTransactionIDsSelector,
    });
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    // Migrated Control workspaces leave `areRulesEnabled` undefined; Violations by submitter then depends on
    // Classic category rules stored on POLICY_CATEGORIES. No selector: mapping this collection would still be
    // large, and shallowEqual on the raw references is cheaper than deepEqual of a transformed copy.
    const [allPolicyCategories] = useOnyx(ONYXKEYS.COLLECTION.POLICY_CATEGORIES);

    // A report awaiting the current user's approval makes the "Needs approval" suggested search relevant even when they
    // are not part of the policy's approval workflow (e.g. an approver chosen manually on a single report).
    // An approval workflow lists "Needs approval" whatever reports await the user, so off screen only a user outside
    // every workflow needs the reports watched. Every write to them would otherwise re-render an always mounted consumer.
    const shouldWatchForApprovals = isScreenFocused || (shouldWatchApprovalsWhileUnfocused && !isApproveSuggestedByPolicies(allPolicies, currentUserLoginAndAccountID?.email));
    const hasReportAwaitingApproval = useHasReportAwaitingApproval(shouldWatchForApprovals, shouldStayIdleWhileUnfocused);
    const {shouldShowRejectedSuggestion, shouldShowHeldSuggestion} = useRejectedAndHeldSearchVisibility(isScreenFocused || shouldWatchRejectedAndHeldWhileUnfocused);
    // Compute Bills visibility once on an unfocused mount and then freeze so background report writes do not scan all reports again.
    const {hasBills, hasBillReports, hasBillAwaitingApproval, hasStandaloneInvoice} = useBillSearchVisibility(isScreenFocused || shouldWatchBillsWhileUnfocused);
    const [pendingReportCreation, setPendingReportCreation] = useState<{policyID: string; policyName?: string; onConfirm: (shouldDismissEmptyReportsConfirmation: boolean) => void} | null>(
        null,
    );

    const handlePendingConfirm = (shouldDismissEmptyReportsConfirmation: boolean) => {
        pendingReportCreation?.onConfirm(shouldDismissEmptyReportsConfirmation);
        setPendingReportCreation(null);
    };

    const handlePendingCancel = () => {
        setPendingReportCreation(null);
    };

    const {openCreateReportConfirmation} = useCreateEmptyReportConfirmation({
        policyID: pendingReportCreation?.policyID,
        policyName: pendingReportCreation?.policyName ?? '',
        onConfirm: handlePendingConfirm,
        onCancel: handlePendingCancel,
    });

    useEffect(() => {
        if (!pendingReportCreation) {
            return;
        }
        openCreateReportConfirmation();
    }, [pendingReportCreation, openCreateReportConfirmation]);

    const typeMenuSections = createTypeMenuSections({
        currentUserEmail: currentUserLoginAndAccountID?.email,
        currentUserAccountID: currentUserLoginAndAccountID?.accountID,
        cardFeedsByPolicy,
        defaultCardFeed,
        policies: allPolicies,
        savedSearches,
        isOffline,
        defaultExpensifyCard,
        draftTransactionIDs,
        isTrackIntentUser: isTrackIntentUser ?? false,
        hasReportAwaitingApproval,
        shouldShowRejectedSuggestion,
        shouldShowHeldSuggestion,
        hasBills,
        hasBillReports,
        hasBillAwaitingApproval,
        hasStandaloneInvoice,
        policyCategories: allPolicyCategories,
        session: currentUserLoginAndAccountID,
    });

    return typeMenuSections;
};

const useSearchTypeMenuSectionsForNavigation = (
    isScreenFocused = true,
    shouldStayIdleWhileUnfocused = false,
    shouldWatchApprovalsWhileUnfocused = false,
    shouldWatchRejectedAndHeldWhileUnfocused = false,
    shouldWatchBillsWhileUnfocused = false,
) => {
    const typeMenuSections = useSearchTypeMenuSections(
        isScreenFocused,
        shouldStayIdleWhileUnfocused,
        shouldWatchApprovalsWhileUnfocused,
        shouldWatchRejectedAndHeldWhileUnfocused,
        shouldWatchBillsWhileUnfocused,
    );
    const {isBetaEnabled} = usePermissions();

    let sections = typeMenuSections;
    if (!isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL)) {
        sections = omitTravelApprovalMenuItems(sections);
    }
    if (!isBetaEnabled(CONST.BETAS.FLAT_NAV)) {
        sections = omitFlatNavOnlyMenuItems(sections);
    }
    if (!isBetaEnabled(CONST.BETAS.FLAT_NAV) || !isBetaEnabled(CONST.BETAS.ACCOUNTING_WORKFLOWS)) {
        sections = omitAccountingWorkflowsMenuItems(sections);
    }

    return omitInsightsPageMenuItems(sections);
};

export default useSearchTypeMenuSections;
export {useSearchTypeMenuSectionsForNavigation};
