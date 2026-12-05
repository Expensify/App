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
import type {SearchKey} from '@libs/SearchKeyUtils';

import useShouldShowInsightsWorkspaceControl from '@pages/Insights/controls/useShouldShowInsightsWorkspaceControl';
import getInsightsDateLabel from '@pages/Insights/getInsightsDateLabel';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import {View} from 'react-native';

import InsightTitleDropdown from './InsightTitleDropdown';
import useHomeInsightConfigs from './useHomeInsightConfigs';
import useInsightChartPaddingStyle from './useInsightChartPaddingStyle';
import useInsightData from './useInsightData';

function InsightsSectionContent() {
    const styles = useThemeStyles();
    const chartPaddingStyle = useInsightChartPaddingStyle();
    const {translate, dateFnsLocale} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Expand']);

    const {configs: insightConfigs, date, shouldShowRunningTotal} = useHomeInsightConfigs();
    const [selectedKey] = useOnyx(ONYXKEYS.NVP_HOME_SELECTED_INSIGHT);

    // The persisted key can name an insight the user is no longer eligible for, so fall back to the first option.
    const config = insightConfigs.find((insightConfig) => insightConfig.key === selectedKey) ?? insightConfigs.at(0);
    const {queryJSON, groupBy, view, data, state, retry} = useInsightData(config);
    const shouldShowWorkspaceControl = useShouldShowInsightsWorkspaceControl();

    const onSelectInsight = (key: SearchKey) => {
        if (key === config?.key) {
            return;
        }
        setNameValuePair(ONYXKEYS.NVP_HOME_SELECTED_INSIGHT, key, config?.key ?? key);
    };

    if (!config || !queryJSON || !groupBy) {
        return null;
    }

    const navigateToInsights = () => Navigation.navigate(ROUTES.INSIGHTS.getRoute(CONST.INSIGHTS.DASHBOARD.SPEND));

    const showRunningTotal = shouldShowRunningTotal && config.key === CONST.INSIGHTS.GRAPH.SPEND_OVER_TIME && view === CONST.SEARCH.VIEW.LINE;

    const widget = (
        <WidgetContainer
            titleContent={
                <>
                    <InsightTitleDropdown
                        configs={insightConfigs}
                        selectedKey={config.key}
                        onSelect={onSelectInsight}
                    />
                    <Text
                        variant="label"
                        style={styles.textSupporting}
                        numberOfLines={1}
                    >
                        {getInsightsDateLabel(date, translate, dateFnsLocale)}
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
            {state === INSIGHTS_CHART_STATE.EMPTY && (
                <ChartEmptyState
                    testID="insightsSectionEmptyState"
                    title={translate(config.emptyTitleKey)}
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
                        shouldShowRunningTotal={showRunningTotal}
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
