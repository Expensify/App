import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import Header from '@components/Header';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import {buildViewOnSpendQuery} from '@components/Search/chartDrillDown';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {InsightsDetailsParamList} from '@libs/Navigation/types';
import {buildSearchQueryString} from '@libs/SearchQueryUtils';

import getInsightsLastDay from '@pages/Insights/getInsightsLastDay';
import {INSIGHTS_GROUP_BY_OPTIONS} from '@pages/Insights/insightsFilters';
import {scopeInsightsDrillDownQuery} from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import {getYear, parseISO} from 'date-fns';
import React from 'react';

import InsightsBiggestChanges from './InsightsBiggestChanges';
import InsightsBreakdown from './InsightsBreakdown';
import InsightsComplianceSummary from './InsightsComplianceSummary';
import InsightsDetailsSectionError from './InsightsDetailsSectionError';
import {getInsightsDetailsSectionStates, INSIGHTS_DETAILS_SECTION_STATE} from './insightsDetailsSectionState';
import InsightsRecentHistory from './InsightsRecentHistory';
import InsightsSpendSummary from './InsightsSpendSummary';
import InsightsTopExpenses from './InsightsTopExpenses';
import InsightsViolationRule from './InsightsViolationRule';
import useBiggestChangesGroupBy from './useBiggestChangesGroupBy';
import useInsightsDetailsItem from './useInsightsDetailsItem';
import useInsightsDetailsQueries from './useInsightsDetailsQueries';
import useInsightsTopExpenses from './useInsightsTopExpenses';
import useRequestInsightsDetails from './useRequestInsightsDetails';

type InsightsDetailsPageProps = PlatformStackScreenProps<InsightsDetailsParamList, typeof SCREENS.INSIGHTS_DETAILS>;

/** Details of a point clicked on an Insights chart, opened in the RHP. */
function InsightsDetailsPage({route}: InsightsDetailsPageProps) {
    const styles = useThemeStyles();
    const {translate, numberFormat} = useLocalize();
    const {isOffline} = useNetwork();
    const {convertToDisplayString} = useCurrencyListActions();

    // The clicked item and the chart it was clicked on, from the URL
    const {graphKey, item: itemKey, start: periodStart, end: periodEnd, asOf} = route.params;
    const periodGroupBy = INSIGHTS_GROUP_BY_OPTIONS.find((option) => option === route.params.period);
    const {dashboardID, chartSpec, chartTitle, filters, item, itemColor, violationStage} = useInsightsDetailsItem(route.params);
    const isCompliance = dashboardID === CONST.INSIGHTS.DASHBOARD.COMPLIANCE;
    const isTopSpenders = graphKey === CONST.INSIGHTS.GRAPH.TOP_SPENDERS;
    const isTopViolations = graphKey === CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS;

    const {
        option: biggestChangesGroupByOption,
        requestedGroupBy: requestedBiggestChangesGroupBy,
        options: biggestChangesGroupByOptions,
        setGroupBy: setBiggestChangesGroupBy,
    } = useBiggestChangesGroupBy(dashboardID ?? CONST.INSIGHTS.DASHBOARD.SPEND, filters.policyIDs);
    const biggestChangesGroupBy = biggestChangesGroupByOption.groupBy;

    // The panel's requests, which can only be built once the item resolves
    const {drillDownQuery, topExpensesQueryJSON, recentHistoryQueryJSON, detailsQuery, biggestChangesQuery, isComplianceScopeEmpty} = useInsightsDetailsQueries({
        dashboardID,
        chartSpec,
        filters,
        item,
        itemKey,
        periodStart,
        periodEnd,
        periodGroupBy,
        asOf,
        biggestChangesGroupBy: requestedBiggestChangesGroupBy,
        violationStage,
    });

    // Fetches the panel's sections and reads which of them have loaded
    const {requestDetails, requestTopExpenses, requestBiggestChanges} = useRequestInsightsDetails(
        detailsQuery,
        // Top spenders gets its Top expenses only from the Details response, which covers just the workspaces the user can see spenders in
        isTopSpenders ? undefined : topExpensesQueryJSON,
        isCompliance,
        biggestChangesQuery && {query: biggestChangesQuery, groupBy: biggestChangesGroupBy},
    );
    const [details] = useOnyx(`${ONYXKEYS.COLLECTION.INSIGHTS_DETAILS}${detailsQuery?.hash}`);
    const topExpenses = useInsightsTopExpenses(topExpensesQueryJSON);

    const shouldShowSummary = !!detailsQuery;
    const shouldShowRecentHistory = !!detailsQuery && !!chartSpec?.detailsSections?.includes(CONST.INSIGHTS.DETAILS_SECTION.RECENT_HISTORY);
    const shouldShowBiggestChanges = !!detailsQuery && !!chartSpec?.detailsSections?.includes(CONST.INSIGHTS.DETAILS_SECTION.BIGGEST_CHANGES);
    // Top submitters at approval would open panels that count violations at submission
    const isTopViolationsAtApproval = isTopViolations && violationStage === CONST.INSIGHTS.VIOLATION_STAGE.APPROVED;
    const shouldShowBreakdown = !!detailsQuery && !!chartSpec?.detailsSections?.includes(CONST.INSIGHTS.DETAILS_SECTION.BREAKDOWN) && !isTopViolationsAtApproval;
    const shouldShowTopExpenses = !!topExpensesQueryJSON && (!isTopSpenders || !!detailsQuery);

    const shownSections = [
        shouldShowSummary ? CONST.INSIGHTS.DETAILS_SECTION.SUMMARY : undefined,
        shouldShowRecentHistory ? CONST.INSIGHTS.DETAILS_SECTION.RECENT_HISTORY : undefined,
        shouldShowBiggestChanges ? CONST.INSIGHTS.DETAILS_SECTION.BIGGEST_CHANGES : undefined,
        shouldShowBreakdown ? CONST.INSIGHTS.DETAILS_SECTION.BREAKDOWN : undefined,
        shouldShowTopExpenses ? CONST.INSIGHTS.DETAILS_SECTION.TOP_EXPENSES : undefined,
    ].filter((section) => section !== undefined);
    const sectionStates = getInsightsDetailsSectionStates({details, isOffline, biggestChangesGroupBy, topExpensesState: topExpenses.state, shownSections});
    // The Edit rule row works offline, so Top violations keep their sections to show it
    const shouldShowFullPageOffline = sectionStates.isEverySectionOffline && !isTopViolations;
    // Summary, Recent history and Breakdown share one error state, shown in place of the GetInsightsDetails sections
    // Errors of Biggest changes' own request stay in its card, and Top expenses loaded by Search stay on screen
    const detailsStates = shownSections
        .filter(
            (section) =>
                section === CONST.INSIGHTS.DETAILS_SECTION.SUMMARY || section === CONST.INSIGHTS.DETAILS_SECTION.RECENT_HISTORY || section === CONST.INSIGHTS.DETAILS_SECTION.BREAKDOWN,
        )
        .map((section) => sectionStates[section]);
    const isDetailsStale = detailsStates.some((state) => state === INSIGHTS_DETAILS_SECTION_STATE.STALE);
    const hasDetailsFailed = isDetailsStale || detailsStates.some((state) => state === INSIGHTS_DETAILS_SECTION_STATE.ERROR);

    // View all opens the section's expenses in Spend. On Top spenders, they're kept to the workspaces the response covered
    const topExpensesViewAllQueryJSON = isTopSpenders ? scopeInsightsDrillDownQuery(topExpensesQueryJSON, details?.eligiblePolicyIDs) : topExpensesQueryJSON;
    const recentHistoryViewAllQueryJSON = isTopSpenders ? scopeInsightsDrillDownQuery(recentHistoryQueryJSON, details?.eligiblePolicyIDs) : recentHistoryQueryJSON;

    const formatHistoryTotal = (total: number) =>
        isCompliance ? translate('insightsPage.headline.violationCount', {count: total, formattedCount: numberFormat(total)}) : convertToDisplayString(total, filters.groupCurrency);

    if (!dashboardID || !chartSpec || !item || isComplianceScopeEmpty) {
        return (
            <ScreenWrapper testID="InsightsDetailsPage">
                <FullPageNotFoundView shouldShow />
            </ScreenWrapper>
        );
    }

    return (
        <ScreenWrapper
            testID="InsightsDetailsPage"
            shouldShowOfflineIndicatorInWideScreen
            includeSafeAreaPaddingBottom={false}
        >
            <Header>
                <Header.BackButton />
                <Header.Title
                    title={item.title}
                    subtitle={chartTitle}
                />
            </Header>
            {!!item && !!drillDownQuery && (
                <ScrollView
                    contentContainerStyle={[styles.flexGrow1, styles.ph5, styles.pb5, styles.gap5]}
                    addBottomSafeAreaPadding
                >
                    {shouldShowFullPageOffline && <FullPageOfflineBlockingView addBottomSafeAreaPadding={false}>{null}</FullPageOfflineBlockingView>}
                    {hasDetailsFailed && (
                        <InsightsDetailsSectionError
                            isStale={isDetailsStale}
                            style={shouldShowTopExpenses && !detailsQuery?.loadsTopExpenses ? styles.insightsDetailsError : undefined}
                            onRetry={requestDetails}
                        />
                    )}
                    {hasDetailsFailed && isTopViolations && (
                        <InsightsViolationRule
                            policyIDs={filters.policyIDs}
                            violation={itemKey}
                            style={[styles.highlightBG, styles.borderRadiusComponentLarge, styles.p4]}
                        />
                    )}
                    {!shouldShowFullPageOffline && (
                        <>
                            {!hasDetailsFailed && (
                                <>
                                    {shouldShowSummary && isCompliance && (
                                        <InsightsComplianceSummary
                                            query={detailsQuery}
                                            summary={details?.summary}
                                            state={sectionStates.summary}
                                        >
                                            {isTopViolations && (
                                                <InsightsViolationRule
                                                    policyIDs={filters.policyIDs}
                                                    violation={itemKey}
                                                    style={[styles.ph4, styles.pt1, styles.pb4]}
                                                />
                                            )}
                                        </InsightsComplianceSummary>
                                    )}
                                    {shouldShowSummary && !isCompliance && (
                                        <InsightsSpendSummary
                                            query={detailsQuery}
                                            currency={filters.groupCurrency}
                                            summary={details?.summary}
                                            state={sectionStates.summary}
                                        />
                                    )}
                                    {shouldShowRecentHistory && (
                                        <InsightsRecentHistory
                                            query={detailsQuery}
                                            history={details?.recentHistory}
                                            summary={details?.summary}
                                            state={sectionStates.recentHistory}
                                            formatTotal={formatHistoryTotal}
                                            color={itemColor}
                                            itemTitle={item.title}
                                            viewAllQuery={!item.shouldHideViewAll && recentHistoryViewAllQueryJSON ? buildSearchQueryString(recentHistoryViewAllQueryJSON) : undefined}
                                            currentYear={getYear(parseISO(getInsightsLastDay(asOf)))}
                                        />
                                    )}
                                    {shouldShowBreakdown && (
                                        <InsightsBreakdown
                                            breakdown={details?.breakdown}
                                            groupBy={isTopViolations ? CONST.SEARCH.GROUP_BY.FROM : CONST.SEARCH.GROUP_BY.VIOLATION}
                                            state={sectionStates.breakdown}
                                            asOfDate={asOf}
                                            period={periodStart && periodEnd ? {start: periodStart, end: periodEnd} : undefined}
                                            periodGroupBy={periodGroupBy}
                                            violationStage={violationStage}
                                        />
                                    )}
                                    {shouldShowBiggestChanges && (
                                        <InsightsBiggestChanges
                                            dashboardID={dashboardID}
                                            changes={details?.biggestChanges?.[biggestChangesGroupBy]}
                                            summary={details?.summary}
                                            groupByOption={biggestChangesGroupByOption}
                                            groupByOptions={biggestChangesGroupByOptions}
                                            onGroupByChange={setBiggestChangesGroupBy}
                                            state={sectionStates.biggestChanges}
                                            onRetry={requestBiggestChanges}
                                            asOfDate={asOf}
                                            period={detailsQuery.period}
                                            periodGroupBy={detailsQuery.periodGroupBy}
                                            violationStage={violationStage}
                                        />
                                    )}
                                </>
                            )}
                            {shouldShowTopExpenses && !(hasDetailsFailed && detailsQuery?.loadsTopExpenses) && (
                                <InsightsTopExpenses
                                    expenses={topExpenses.expenses}
                                    violationsByTransactionID={topExpenses.violationsByTransactionID}
                                    state={sectionStates.topExpenses}
                                    title={translate(isCompliance ? 'insightsPage.flaggedExpenses' : 'insightsPage.topExpenses')}
                                    emptyText={isCompliance ? translate('insightsPage.noFlaggedExpensesInRange') : undefined}
                                    viewAllQuery={!item.shouldHideViewAll && topExpensesViewAllQueryJSON ? buildViewOnSpendQuery(topExpensesViewAllQueryJSON) : undefined}
                                    onRetry={requestTopExpenses}
                                />
                            )}
                        </>
                    )}
                </ScrollView>
            )}
        </ScreenWrapper>
    );
}

export default InsightsDetailsPage;
