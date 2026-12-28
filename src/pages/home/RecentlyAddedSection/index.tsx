import {useWideRHPActions} from '@components/WideRHPContextProvider';
import WidgetContainer from '@components/WidgetContainer';
import WidgetHeaderMenu from '@components/WidgetHeaderMenu';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useIsAnonymousUser from '@hooks/useIsAnonymousUser';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';
import useThemeStyles from '@hooks/useThemeStyles';

import {CAROUSEL_SOURCE, setActiveTransactionIDs} from '@libs/actions/TransactionThreadNavigation';
import Log from '@libs/Log';
import {canUseSingleExpenseTableView} from '@libs/MoneyRequestReportUtils';
import Navigation from '@libs/Navigation/Navigation';
import {isOneTransactionReport} from '@libs/ReportUtils';
import {buildQueryStringFromFilterFormValues} from '@libs/SearchQueryUtils';
import type {TransactionThreadNavigationDescriptor} from '@libs/TransactionThreadNavigationUtils';
import {getReportIDToOpenForExpense} from '@libs/TransactionThreadNavigationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {useIsFocused} from '@react-navigation/native';
import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedByPolicyIDSelector} from '@selectors/Policy';
import React, {useState} from 'react';
import Onyx from 'react-native-onyx';

import type {RecentlyAddedItem} from './useRecentlyAddedData';

import RecentlyAddedPlaceholder from './RecentlyAddedPlaceholder';
import RecentlyAddedRow from './RecentlyAddedRow';
import {buildRecentlyAddedExpense, useRecentlyAddedData} from './useRecentlyAddedData';

function RecentlyAddedSection() {
    const {transactions, isAwaitingFirstResult} = useRecentlyAddedData();
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {cardRowHoverInset} = useLayoutSpacing();
    // The hovered receipt preview is a portal on document.body, so it isn't dismissed by navigation alone.
    // Once the screen blurs (e.g. after opening an expense), we hide the preview instead of leaving it floating over the RHP.
    const isFocused = useIsFocused();
    const [hoveredRowIndex, setHoveredRowIndex] = useState<number | undefined>();
    const icons = useMemoizedLazyExpensifyIcons(['Receipt']);
    const {markReportRHPWidth} = useWideRHPActions();
    const {email: currentUserEmail, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [personalDetails] = usePersonalDetailsByIDs([
        currentUserAccountID,
        ...transactions.flatMap((transaction) => [transaction.reportAction?.actorAccountID, transaction.snapshotReport?.ownerAccountID]),
    ]);
    const isAnonymousUser = useIsAnonymousUser();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [fullPolicySnapshotLastModifiedByPolicyID] = useOnyx(ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT, {selector: fullPolicySnapshotLastModifiedByPolicyIDSelector});
    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();

    const hasExpenses = transactions.length > 0;
    const listBottomPadding = shouldUseNarrowLayout ? styles.pb2 : styles.pb5;

    const openExpense = async (item: RecentlyAddedItem) => {
        // Rows read their own live data, so the full siblings are read only now, on press.
        let localTransactions;
        let localReports;
        try {
            [localTransactions, localReports] = await Promise.all([
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- Home is never inside a Search scope, so the rows read live data too
                Onyx.multiGet(transactions.map((sibling) => `${ONYXKEYS.COLLECTION.TRANSACTION}${sibling.transactionID}` as const)),
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- Home is never inside a Search scope, so the rows read live data too
                Onyx.multiGet(transactions.map((sibling) => `${ONYXKEYS.COLLECTION.REPORT}${sibling.reportID}` as const)),
            ]);
        } catch (error) {
            Log.warn('[RecentlyAddedSection] Failed to read the expenses to open', {error});
            return;
        }
        const resolvedSiblings = transactions
            .map((sibling, index) => buildRecentlyAddedExpense(sibling, localTransactions.at(index), localReports.at(index), translate))
            .filter((sibling) => !!sibling);
        const expense = resolvedSiblings.find((sibling) => sibling.transactionID === item.transactionID);
        if (!expense) {
            return;
        }

        // Resolve only the tapped expense now. getReportIDToOpenForExpense may create a transaction thread, so
        // resolving every sibling up front would create a thread for each multi-expense sibling on a single tap.
        // Instead, seed the cheap snapshot-derived descriptors and let the carousel resolve each sibling lazily,
        // one at a time, only when the user actually navigates to it.
        const resolveContext = {
            introSelected,
            conciergeChat,
            isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
            hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
            currentUserEmail,
            currentUserAccountID,
            personalDetails,
            fullPolicySnapshotLastModifiedByPolicyID,
        };
        // In the table view a single-expense report lists its expense as a row, so its thread is no longer the same
        // screen as the report. Open the report instead, the same way Spend does, so the expense shows in the view the
        // user chose. The count comes from the report, because only this one expense is known here.
        const shouldOpenSingleExpenseReport =
            shouldUseSingleExpenseTableView &&
            isOneTransactionReport(expense.report) &&
            canUseSingleExpenseTableView(expense.report, [expense.transaction], expense.reportAction ? [expense.reportAction] : []);
        const reportID = shouldOpenSingleExpenseReport ? expense.reportID : getReportIDToOpenForExpense(expense, resolveContext);

        // A pending-delete row keeps its ID but gets no descriptor. The carousel hides it while the delete is
        // pending and re-adds it if the delete rolls back, both from its live transaction. A descriptor would keep
        // it in the arrows after the delete syncs and its live copy is gone, landing the arrow on "not here".
        const siblingTransactionIDs = transactions.map((sibling) => sibling.transactionID);
        const navigableSiblings = resolvedSiblings.filter((sibling) => sibling.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        const siblingDescriptorsByTransactionID = navigableSiblings.reduce<Record<string, TransactionThreadNavigationDescriptor>>((map, sibling) => {
            // eslint-disable-next-line no-param-reassign
            map[sibling.transactionID] = {
                reportID: sibling.reportID,
                transaction: sibling.transaction,
                reportAction: sibling.reportAction,
                report: sibling.report,
            };
            return map;
        }, {});

        // Each row opens a single-expense view that always lands in (Wide) RHP on both layouts so the carousel
        // arrows are available. Marking the report as an expense lets the RHP open wide immediately, before its
        // data loads, instead of flickering from narrow to wide.
        setActiveTransactionIDs(siblingTransactionIDs, {source: CAROUSEL_SOURCE.homeRecentlyAdded, descriptors: siblingDescriptorsByTransactionID}).then(() => {
            // The table opens super wide, so mark it now instead of growing the RHP once the report loads
            markReportRHPWidth(reportID, shouldOpenSingleExpenseReport ? 'super-wide' : 'wide');
            // The anchor is what lets the header show the carousel on a cold open: getReportIDToOpenForExpense
            // stores the thread only when the expense's IOU action is on the device, so otherwise the header has no
            // transaction of its own until OpenReport round-trips, and the counter would pop in only after that.
            Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID, backTo: ROUTES.HOME, anchorTransactionID: expense.transactionID}));
        });
    };

    const navigateToExpensesPage = () => {
        Navigation.navigate(
            ROUTES.SEARCH_ROOT.getRoute({
                query: buildQueryStringFromFilterFormValues({type: CONST.SEARCH.DATA_TYPES.EXPENSE}),
                searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES,
            }),
        );
    };

    // Guests (anonymous users) viewing a public room have no expenses of their own, so the section is hidden
    // entirely rather than showing the empty state.
    if (isAnonymousUser) {
        return null;
    }

    const overflowMenu = hasExpenses ? (
        <WidgetHeaderMenu
            testID="recentlyAddedOverflowMenu"
            sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.RECENTLY_ADDED_OVERFLOW_MENU}
            menuItems={[
                {
                    text: translate('homePage.recentlyAddedSection.viewAll'),
                    sentryLabel: CONST.SENTRY_LABEL.HOME_PAGE.RECENTLY_ADDED_OVERFLOW_MENU_VIEW_ALL,
                    icon: icons.Receipt,
                    onSelected: navigateToExpensesPage,
                    shouldCallAfterModalHide: true,
                },
            ]}
        />
    ) : undefined;

    return (
        <WidgetContainer
            title={translate('homePage.recentlyAddedSection.title')}
            titleRightContent={overflowMenu}
            // The skeleton stands in for the rows, so it needs their bottom padding to avoid a jump when they land.
            // The empty state never had it, so it keeps its existing spacing.
            containerStyles={hasExpenses || isAwaitingFirstResult ? listBottomPadding : undefined}
        >
            {hasExpenses ? (
                transactions.map((item, index) => (
                    <RecentlyAddedRow
                        key={item.transactionID}
                        item={item}
                        onPress={() => {
                            openExpense(item);
                        }}
                        shouldShowSeparator={index < transactions.length - 1}
                        // The separators touching the hovered row disappear, so the rounded hover background doesn't sit between two lines
                        isSeparatorHidden={hoveredRowIndex === index || hoveredRowIndex === index + 1}
                        onHoverIn={() => setHoveredRowIndex(index)}
                        onHoverOut={() => setHoveredRowIndex((current) => (current === index ? undefined : current))}
                        shouldShowReceiptPreview={isFocused}
                        rowStyle={[cardRowHoverInset, styles.br2]}
                    />
                ))
            ) : (
                <RecentlyAddedPlaceholder shouldShowSkeleton={isAwaitingFirstResult} />
            )}
        </WidgetContainer>
    );
}

export default RecentlyAddedSection;
