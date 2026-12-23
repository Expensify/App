import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import ChartErrorState from '@components/Search/ChartErrorState';
import ChartOfflineState from '@components/Search/ChartOfflineState';
import type {TransactionListItemType} from '@components/Search/SearchList/ListItem/types';
import type {SearchQueryString} from '@components/Search/types';
import SearchRowSkeleton from '@components/Skeletons/SearchRowSkeleton';
import Text from '@components/Text';
import TransactionItemRow from '@components/TransactionItemRow';
import {useWideRHPActions} from '@components/WideRHPContextProvider';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useHoveredRowSeparators from '@hooks/useHoveredRowSeparators';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import {CAROUSEL_SOURCE, setActiveTransactionIDs} from '@libs/actions/TransactionThreadNavigation';
import DateUtils from '@libs/DateUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getTransactionDisplayAmount} from '@libs/ReportUtils';
import type {TransactionThreadNavigationDescriptor} from '@libs/TransactionThreadNavigationUtils';
import {getReportIDToOpenForExpense} from '@libs/TransactionThreadNavigationUtils';
import {getCreated, getCurrency, isScanning} from '@libs/TransactionUtils';

import {TOP_EXPENSES_LIMIT} from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedByPolicyIDSelector} from '@selectors/Policy';
import React from 'react';
import {View} from 'react-native';

import type {InsightsDetailsSectionState} from './insightsDetailsSectionState';

import InsightsDetailsSectionHeader from './InsightsDetailsSectionHeader';
import {INSIGHTS_DETAILS_SECTION_STATE} from './insightsDetailsSectionState';
import InsightsDetailsViewAllLink from './InsightsDetailsViewAllLink';
import InsightsFlaggedExpenseRow from './InsightsFlaggedExpenseRow';

type InsightsTopExpensesProps = {
    /** Largest expenses behind the clicked item, largest first */
    expenses: TransactionListItemType[];

    /** Labels of each expense's violations by transaction ID, shown instead of the expense row when set */
    violationsByTransactionID: Record<string, string[]> | undefined;

    state: InsightsDetailsSectionState;

    title: string;

    /** Shown in place of the list when the query has no expenses, the section is hidden without it */
    emptyText?: string;

    /** Omit to hide View all when the expenses cannot be opened with the same scope. */
    viewAllQuery?: SearchQueryString;
    onRetry: () => void;
};

/** Lists the largest expenses behind the clicked item, each opening in the RHP. */
function InsightsTopExpenses({expenses, violationsByTransactionID, state, title, emptyText, viewAllQuery, onRetry}: InsightsTopExpensesProps) {
    const styles = useThemeStyles();
    const {translate, dateFnsLocale} = useLocalize();
    const {cardMenuItemBleed, cardMenuItemPadding} = useLayoutSpacing();
    const {isSeparatorAfterRowHidden, getRowHoverHandlers} = useHoveredRowSeparators();
    const {convertToDisplayString} = useCurrencyListActions();
    const isEmpty = state === INSIGHTS_DETAILS_SECTION_STATE.READY && expenses.length === 0;

    // Data for choosing which report an opened expense shows in
    const {markReportRHPWidth} = useWideRHPActions();
    const {email: currentUserEmail, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [personalDetails] = usePersonalDetailsByIDs([currentUserAccountID, ...expenses.flatMap((expense) => [expense.reportAction?.actorAccountID, expense.report?.ownerAccountID])]);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [fullPolicySnapshotLastModifiedByPolicyID] = useOnyx(ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT, {selector: fullPolicySnapshotLastModifiedByPolicyIDSelector});

    const getRowAccessibilityLabel = (expense: TransactionListItemType) => {
        const amount = isScanning(expense)
            ? translate('iou.receiptStatusTitle')
            : convertToDisplayString(getTransactionDisplayAmount(expense, expense.report, expense.policy), getCurrency(expense));
        const created = getCreated(expense);
        const date = DateUtils.formatToMonthDayWithOptionalYearInUTC(created, dateFnsLocale);
        return [expense.formattedMerchant ?? expense.merchant, amount, date, ...(violationsByTransactionID?.[expense.transactionID] ?? [])].filter(Boolean).join(', ');
    };

    // Opens the expense in the RHP, with the other listed expenses a swipe away
    const openExpense = (expense: TransactionListItemType) => {
        const descriptors = Object.fromEntries(
            expenses.map((sibling): [string, TransactionThreadNavigationDescriptor] => [
                sibling.transactionID,
                {reportID: sibling.reportID ?? CONST.REPORT.UNREPORTED_REPORT_ID, transaction: sibling, reportAction: sibling.reportAction, report: sibling.report},
            ]),
        );
        const reportID = getReportIDToOpenForExpense(descriptors[expense.transactionID], {
            introSelected,
            conciergeChat,
            isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
            hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
            currentUserEmail,
            currentUserAccountID,
            personalDetails,
            fullPolicySnapshotLastModifiedByPolicyID,
        });
        setActiveTransactionIDs(
            expenses.map((sibling) => sibling.transactionID),
            {source: CAROUSEL_SOURCE.insightsTopExpenses, descriptors},
        ).then(() => {
            markReportRHPWidth(reportID, 'wide');
            Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID, backTo: Navigation.getActiveRoute(), anchorTransactionID: expense.transactionID}));
        });
    };

    if (isEmpty && !emptyText) {
        return null;
    }

    return (
        <View style={[styles.highlightBG, styles.borderRadiusComponentLarge, styles.overflowHidden]}>
            <InsightsDetailsSectionHeader title={title}>
                {!!viewAllQuery && expenses.length > 0 && (
                    <InsightsDetailsViewAllLink
                        query={viewAllQuery}
                        accessibilityLabel={`${translate('insightsPage.viewAll')}, ${title}`}
                        sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.DETAILS_TOP_EXPENSES_VIEW_ALL}
                    />
                )}
            </InsightsDetailsSectionHeader>
            <View style={styles.borderTop}>
                {state === INSIGHTS_DETAILS_SECTION_STATE.LOADING && (
                    <SearchRowSkeleton
                        shouldAnimate
                        fixedNumItems={TOP_EXPENSES_LIMIT}
                        shouldUseNarrowLayout
                    />
                )}
                {state === INSIGHTS_DETAILS_SECTION_STATE.OFFLINE && <ChartOfflineState />}
                {(state === INSIGHTS_DETAILS_SECTION_STATE.STALE || state === INSIGHTS_DETAILS_SECTION_STATE.ERROR) && (
                    <View style={styles.pt5}>
                        <ChartErrorState
                            isStale={state === INSIGHTS_DETAILS_SECTION_STATE.STALE}
                            onRetry={onRetry}
                        />
                    </View>
                )}
                {isEmpty && (
                    <Text
                        variant="label"
                        style={[styles.textSupporting, styles.p4]}
                    >
                        {emptyText}
                    </Text>
                )}
                {expenses.map((item, index) => (
                    <View
                        key={item.keyForList}
                        // The separators touching the hovered row disappear, so the rounded hover background doesn't sit between two lines.
                        // A hidden separator keeps its height, so hovering a row doesn't shift the rows below.
                        style={[styles.ph4, index < expenses.length - 1 && styles.borderBottom, isSeparatorAfterRowHidden(index) && styles.borderTransparent]}
                    >
                        <PressableWithFeedback
                            onPress={() => openExpense(item)}
                            accessibilityRole={CONST.ROLE.BUTTON}
                            accessibilityLabel={getRowAccessibilityLabel(item)}
                            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.DETAILS_TOP_EXPENSE}
                            wrapperStyle={styles.w100}
                            {...getRowHoverHandlers(index)}
                            hoverStyle={styles.hoveredComponentBG}
                            // The wrapper pads the row like the section title, so the bleed lets the hover background stop short of the card edge while the content stays aligned with the title
                            style={[cardMenuItemBleed, cardMenuItemPadding, styles.br2, styles.pv3]}
                        >
                            {violationsByTransactionID ? (
                                <InsightsFlaggedExpenseRow
                                    expense={item}
                                    violations={violationsByTransactionID[item.transactionID] ?? []}
                                />
                            ) : (
                                <TransactionItemRow
                                    transactionItem={item}
                                    report={item.report}
                                    policy={item.policy}
                                    shouldUseNarrowLayout
                                    isSelected={false}
                                    shouldShowTooltip
                                    shouldShowErrors={false}
                                    shouldShowCategoryOnNarrowLayout={false}
                                    dateColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                                    amountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                                    taxAmountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                                    style={[styles.p0, styles.noBorderRadius]}
                                />
                            )}
                        </PressableWithFeedback>
                    </View>
                ))}
            </View>
        </View>
    );
}

export default InsightsTopExpenses;
