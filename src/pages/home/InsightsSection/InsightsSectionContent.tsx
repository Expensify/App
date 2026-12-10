import type {LocaleContextProps} from '@components/LocaleContextProvider';
import {PressableWithoutFeedback} from '@components/Pressable';
import ChartEmptyState from '@components/Search/ChartEmptyState';
import ChartErrorState from '@components/Search/ChartErrorState';
import ChartOfflineState from '@components/Search/ChartOfflineState';
import SearchChartView from '@components/Search/SearchChartView';
import Text from '@components/Text';
import WidgetContainer from '@components/WidgetContainer';
import WidgetHeaderMenu from '@components/WidgetHeaderMenu';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {setNameValuePair} from '@libs/actions/User';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import Navigation from '@libs/Navigation/Navigation';
import {INSIGHTS_CHART_STATE} from '@libs/resolveInsightsChartData';

import InsightsAllExcludedState from '@pages/Insights/charts/InsightsAllExcludedState';
import useShouldShowInsightsWorkspaceControl from '@pages/Insights/controls/useShouldShowInsightsWorkspaceControl';
import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import getInsightsDateLabel from '@pages/Insights/getInsightsDateLabel';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {InsightsGraphKey} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

import InsightTitleDropdown from './InsightTitleDropdown';
import useHomeInsightConfigs from './useHomeInsightConfigs';
import useInsightChartPaddingStyle from './useInsightChartPaddingStyle';
import useInsightData from './useInsightData';

/** Builds the widget's subtitle: the date range, and what it's compared against. */
function getSubtitle(filters: InsightsFilters, translate: LocaleContextProps['translate'], dateFnsLocale: LocaleContextProps['dateFnsLocale']): string {
    const dateLabel = getInsightsDateLabel(filters.date, translate, dateFnsLocale);
    switch (filters.compare) {
        case CONST.SEARCH.COMPARE.PREVIOUS_PERIOD:
            return translate('insightsPage.compare.versusPreviousPeriod', dateLabel);
        case CONST.SEARCH.COMPARE.AVERAGE:
            return translate('insightsPage.compare.versusAverage', dateLabel);
        default:
            return dateLabel;
    }
}

function InsightsSectionContent() {
    const styles = useThemeStyles();
    const chartPaddingStyle = useInsightChartPaddingStyle();
    const {translate, dateFnsLocale} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Expand']);

    const {configs: insightConfigs, filters} = useHomeInsightConfigs();
    const [selectedKey] = useOnyx(ONYXKEYS.NVP_HOME_SELECTED_INSIGHT);

    // The persisted key can name an insight the user is no longer eligible for, so fall back to the first option.
    const chart = insightConfigs.find((insightConfig) => insightConfig.chart.graphKey === selectedKey)?.chart ?? INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND].headlineChart;
    const {queryJSON, groupBy, view, data, comparison, isEveryItemExcluded, state, shouldShowRunningTotal, trackedFrom, today, retry} = useInsightData(chart, filters);
    const shouldShowWorkspaceControl = useShouldShowInsightsWorkspaceControl();

    const onSelectInsight = (key: InsightsGraphKey) => {
        if (key === chart.graphKey) {
            return;
        }
        setNameValuePair(ONYXKEYS.NVP_HOME_SELECTED_INSIGHT, key, chart.graphKey);
    };

    const navigateToInsights = () => Navigation.navigate(ROUTES.INSIGHTS.getRoute(CONST.INSIGHTS.DASHBOARD.SPEND));

    const widget = (
        <WidgetContainer
            titleContent={
                <>
                    <InsightTitleDropdown
                        configs={insightConfigs}
                        selectedKey={chart.graphKey}
                        onSelect={onSelectInsight}
                    />
                    <Text
                        variant="label"
                        style={styles.textSupporting}
                        numberOfLines={1}
                    >
                        {getSubtitle(filters, translate, dateFnsLocale)}
                    </Text>
                </>
            }
            titleRightContent={
                state === INSIGHTS_CHART_STATE.READY || state === INSIGHTS_CHART_STATE.EMPTY || state === INSIGHTS_CHART_STATE.ERROR ? (
                    <WidgetHeaderMenu
                        testID="insightsOverflowMenu"
                        sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.INSIGHTS_OVERFLOW_MENU}
                        menuItems={[
                            {
                                text: translate('common.view'),
                                sentryLabel: CONST.SENTRY_LABEL.HOME_PAGE.INSIGHTS_OVERFLOW_MENU_VIEW,
                                icon: icons.Expand,
                                onSelected: navigateToInsights,
                                shouldCallAfterModalHide: true,
                            },
                        ]}
                    />
                ) : null
            }
        >
            {state === INSIGHTS_CHART_STATE.OFFLINE && <ChartOfflineState />}
            {state === INSIGHTS_CHART_STATE.EMPTY && !!chart.rankedItems && isEveryItemExcluded && <InsightsAllExcludedState rankedItems={chart.rankedItems} />}
            {state === INSIGHTS_CHART_STATE.EMPTY && !isEveryItemExcluded && (
                <ChartEmptyState
                    testID="insightsSectionEmptyState"
                    title={translate(chart.emptyTitleKey)}
                    description={translate(shouldShowWorkspaceControl ? 'insightsPage.chartEmptyState.tryDifferentDateOrWorkspace' : 'insightsPage.chartEmptyState.tryDifferentDate')}
                />
            )}
            {state === INSIGHTS_CHART_STATE.ERROR && <ChartErrorState onRetry={retry} />}
            {(state === INSIGHTS_CHART_STATE.LOADING || state === INSIGHTS_CHART_STATE.READY) && (
                <View style={chartPaddingStyle}>
                    <SearchChartView
                        queryJSON={queryJSON}
                        view={view}
                        groupBy={groupBy}
                        data={data}
                        isLoading={state === INSIGHTS_CHART_STATE.LOADING}
                        comparison={comparison}
                        shouldShowRunningTotal={shouldShowRunningTotal}
                        trackedFrom={trackedFrom}
                        shouldNameAveragePeriod={chart.shouldNameAveragePeriod}
                        today={today}
                        shouldShowSinglePointAsBar
                        shouldUseResponsiveLabels
                        shouldDrillDownOnPress={false}
                    />
                </View>
            )}
        </WidgetContainer>
    );

    if (canUseTouchScreen()) {
        return widget;
    }

    return (
        <PressableWithoutFeedback
            accessible={false}
            onPress={navigateToInsights}
            sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.INSIGHTS_WIDGET}
        >
            {widget}
        </PressableWithoutFeedback>
    );
}

export default InsightsSectionContent;
