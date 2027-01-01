import type {ExpensifyIconName} from '@components/Icon/ExpensifyIconLoader';
import TabSelectorBase from '@components/TabSelector/TabSelectorBase';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {startInsightsDashboardContentLoadSpan} from '@libs/telemetry/insightsDashboardSpans';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {InsightsDashboardID} from '@src/types/onyx';

import React from 'react';

import INSIGHTS_DASHBOARD_SPECS from './dashboardSpecs';

const DASHBOARD_ICON_NAMES = {
    [CONST.INSIGHTS.DASHBOARD.SPEND]: 'Coins',
    [CONST.INSIGHTS.DASHBOARD.EFFICIENCY]: 'Meter',
    [CONST.INSIGHTS.DASHBOARD.COMPLIANCE]: 'Shield',
} as const satisfies Record<InsightsDashboardID, ExpensifyIconName>;

type InsightsTabSelectorProps = {
    /** Dashboard the route currently displays */
    activeDashboardID: InsightsDashboardID;

    /** Dashboards the user can switch between, in the order their tabs are shown */
    dashboardIDs: InsightsDashboardID[];
};

function InsightsTabSelector({activeDashboardID, dashboardIDs}: InsightsTabSelectorProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const icons = useMemoizedLazyExpensifyIcons(Object.values(DASHBOARD_ICON_NAMES));

    const tabs = dashboardIDs.map((dashboardID) => ({
        key: dashboardID,
        title: translate(INSIGHTS_DASHBOARD_SPECS[dashboardID].labelKey),
        icon: shouldUseNarrowLayout ? icons[DASHBOARD_ICON_NAMES[dashboardID]] : undefined,
        sentryLabel: CONST.SENTRY_LABEL.INSIGHTS.DASHBOARD_TAB,
        testID: `InsightsTab-${dashboardID}`,
    }));

    return (
        <TabSelectorBase
            contentContainerStyles={[styles.ph0, styles.pb0, styles.flexGrow0]}
            tabButtonStyles={shouldUseNarrowLayout ? styles.ph2 : styles.ph6}
            equalWidth={shouldUseNarrowLayout}
            inactiveIconColor={shouldUseNarrowLayout ? theme.textSupporting : undefined}
            tabs={tabs}
            activeTabKey={activeDashboardID}
            itemGroupAccessibilityLabel={translate('common.insights')}
            onTabPress={(dashboardID) => {
                startInsightsDashboardContentLoadSpan();
                Navigation.navigate(ROUTES.INSIGHTS.getRoute(dashboardID));
            }}
        />
    );
}

export default InsightsTabSelector;
