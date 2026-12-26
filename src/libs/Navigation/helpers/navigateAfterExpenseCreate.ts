import {flagNewTransactionForChatPreview} from '@libs/actions/IOU/PendingNewTransactions';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import Log from '@libs/Log';
import {getPreservedNavigatorState} from '@libs/Navigation/AppNavigator/createSplitNavigator/usePreserveNavigatorState';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import {getSearchKeyForDataType} from '@libs/SearchKeyUtils';
import {buildCannedSearchQuery, getCurrentSearchQueryJSON} from '@libs/SearchQueryUtils';
import {setPendingSubmitFollowUpAction} from '@libs/telemetry/submitFollowUpAction';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import dismissModalAndOpenReportInInboxTab from './dismissModalAndOpenReportInInboxTab';
import getModalRouteOnTop from './getModalRouteOnTop';
import isReportTopmostSplitNavigator from './isReportTopmostSplitNavigator';
import isSearchTopmostFullScreenRoute from './isSearchTopmostFullScreenRoute';

type NavigateAfterExpenseCreateParams = {
    /** Report the expense was created in */
    activeReportID?: string;

    /** The created transaction's ID */
    transactionID?: string;

    /** Whether the expense was started from the global create flow (FAB/no existing report) rather than from within a report */
    isFromGlobalCreate?: boolean;

    /** Whether the created item is an invoice rather than a regular expense */
    isInvoice?: boolean;

    /** Whether the destination report already contains transactions */
    hasMultipleTransactions: boolean;

    /** Whether `activeReportID` is the chat whose preview shows this transaction, which only the caller knows. */
    shouldFlagNewTransactionForChatPreview: boolean;

    /** Whether to perform navigation, or only run the side effects */
    shouldNavigate?: boolean;

    /** Whether an expense whose only destination is the self-DM opens in Spend > Expenses, from useShouldOpenSelfDMExpenseInSpend. */
    shouldOpenSelfDMExpenseInSpend?: boolean;

    /**
     * Whether the sole destination for this expense is the current user's self-DM (Personal Space). `shouldOpenSelfDMExpenseInSpend`
     * only applies when this is true, so the same user submitting to a real report or a friend keeps their normal destination.
     */
    isSelfDMDestination?: boolean;
};

function getNavigateAfterCreateSearchNavigatorState() {
    const rootState = navigationRef.getRootState();
    const tabNavigatorRoute = rootState?.routes?.findLast((route) => route.name === NAVIGATORS.TAB_NAVIGATOR);
    const tabState = tabNavigatorRoute?.state ?? (tabNavigatorRoute?.key ? getPreservedNavigatorState(tabNavigatorRoute.key) : undefined);
    const searchNavigatorRoute = tabState?.routes?.findLast((route) => route.name === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
    return searchNavigatorRoute?.state ?? (searchNavigatorRoute?.key ? getPreservedNavigatorState(searchNavigatorRoute.key) : undefined);
}

/**
 * Helper to navigate after an expense is created in order to standardize the post‑creation experience
 * when creating an expense from the global create button.
 * If the expense is created from the global create button then:
 * - If it is created on the inbox tab, it will open the chat report containing that expense.
 * - If it is created elsewhere, it will navigate to Reports > Expense and show the "Expense added" growl.
 */
function navigateAfterExpenseCreate({
    activeReportID,
    transactionID,
    isFromGlobalCreate,
    isInvoice,
    hasMultipleTransactions,
    shouldFlagNewTransactionForChatPreview,
    shouldNavigate = true,
    shouldOpenSelfDMExpenseInSpend = false,
    isSelfDMDestination = false,
}: NavigateAfterExpenseCreateParams) {
    // A self-DM expense that opens in Spend > Expenses counts as "not on inbox" so it falls through to the Search navigation below.
    // Scoped to isSelfDMDestination so other destinations are unaffected.
    const isUserOnInbox = isReportTopmostSplitNavigator() && !(shouldOpenSelfDMExpenseInSpend && isSelfDMDestination);

    // If the expense is not created from global create or is currently on the inbox tab,
    // we just need to dismiss the money request flow screens
    // and open the report chat containing the IOU report
    if (!isFromGlobalCreate || isUserOnInbox || !transactionID) {
        if (shouldNavigate) {
            dismissModalAndOpenReportInInboxTab(activeReportID, isInvoice, hasMultipleTransactions, transactionID);
        }
        if (shouldFlagNewTransactionForChatPreview) {
            flagNewTransactionForChatPreview({chatReportID: activeReportID, transactionID});
        }
        return;
    }

    if (!shouldNavigate) {
        return;
    }

    const type = isInvoice ? CONST.SEARCH.DATA_TYPES.INVOICE : CONST.SEARCH.DATA_TYPES.EXPENSE;
    const searchKey = getSearchKeyForDataType(type);

    // When already on Search ROOT with the same type (expense vs invoice), we navigate to the same screen (no-op or refresh); record as dismiss_modal_only.
    // When on another Search sub-tab (e.g. Chats), or on Search with a different type (e.g. on Invoice, submitting expense), record as navigate_to_search.
    const searchNavigatorState = getNavigateAfterCreateSearchNavigatorState();
    const lastSearchRoute = searchNavigatorState?.routes?.at(-1);
    const isSearchTopmost = isSearchTopmostFullScreenRoute();
    const alreadyOnSearchRoot = isSearchTopmost && lastSearchRoute?.name === SCREENS.SEARCH.ROOT;
    const currentSearchQueryJSON = alreadyOnSearchRoot ? getCurrentSearchQueryJSON() : undefined;
    const isSameSearchType = currentSearchQueryJSON?.type === type;
    const followUpAction = alreadyOnSearchRoot && isSameSearchType ? CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_ONLY : CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.NAVIGATE_TO_SEARCH;
    setPendingSubmitFollowUpAction(followUpAction);

    const queryString = buildCannedSearchQuery({type});

    // Uses the same check as REPLACE_FULLSCREEN_UNDER_RHP, which reveals under any modal, not only the RHP.
    const isModalOnTop = () => !!getModalRouteOnTop(navigationRef.getRootState());
    const navigateToSearch = () => {
        // On the fast path, onConfirm already cleared the flag and dismissed the modal,
        // so this branch is only reached on the slow path (user submitted before the
        // 300ms pre-insert timer fired).
        if (getIsNarrowLayout() && Navigation.getIsFullscreenPreInsertedUnderRHP()) {
            Navigation.clearFullscreenPreInsertedFlag();
            Navigation.dismissModal();
        } else if (getIsNarrowLayout()) {
            const isRHPStillOnTop = navigationRef.getRootState()?.routes?.at(-1)?.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR;
            if (!alreadyOnSearchRoot || !isSameSearchType || isRHPStillOnTop) {
                // forceReplace keeps other callers on the tab they submitted from. It is skipped for self-DM expenses that open in
                // Spend > Expenses so they actually navigate to Search.
                Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: queryString, searchKey}), {forceReplace: !(shouldOpenSelfDMExpenseInSpend && isSelfDMDestination)});
            } else {
                Log.info('[IOU] navigateToSearch: already on matching Search root with RHP dismissed - no-op');
            }
        } else if (isModalOnTop()) {
            Navigation.revealRouteBeforeDismissingModal(ROUTES.SEARCH_ROOT.getRoute({query: queryString, searchKey}));
        } else {
            Log.info('[IOU] navigateToSearch: no modal on top - no-op');
        }
    };

    if (navigationRef.isReady()) {
        navigateToSearch();
    } else {
        Navigation.isNavigationReady().then(navigateToSearch);
    }
}

export default navigateAfterExpenseCreate;
