/** The dashboards of Insights, listed under its row in the flat navigation bar. */
import useSignedInLinkRoute from '@components/Navigation/NavigationTabBar/useSignedInLinkRoute';

import useLocalize from '@hooks/useLocalize';
import useSingleExecution from '@hooks/useSingleExecution';

import {getFlatNavSubnavActiveRowTop} from '@libs/Navigation/FlatNav/FlatNavUtils';
import Navigation from '@libs/Navigation/Navigation';
import {startInsightsDashboardContentLoadSpan} from '@libs/telemetry/insightsDashboardSpans';

import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {InsightsDashboardID} from '@src/types/onyx';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import FlatNavSubnavContainer, {FLAT_NAV_SUBNAV_ITEM_HEIGHT} from './FlatNavSubnavContainer';
import FlatNavSubnavItem from './FlatNavSubnavItem';

type FlatNavInsightsSubnavProps = {
    /** The dashboards the user can open, in render order. The Insights row reads the same list to tell whether a row here holds the highlight. */
    dashboardIDs: InsightsDashboardID[];

    /** The dashboard on screen, undefined when the Insights tab has not shown one */
    activeDashboardID: InsightsDashboardID | undefined;

    /** Whether the list is open. It closes without unmounting, which lets it animate. */
    isVisible: boolean;
};

const DASHBOARD_SENTRY_LABELS: Record<InsightsDashboardID, SentryLabel> = {
    [CONST.INSIGHTS.DASHBOARD.SPEND]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.FLAT_NAV_INSIGHTS_DASHBOARD.SPEND,
    [CONST.INSIGHTS.DASHBOARD.EFFICIENCY]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.FLAT_NAV_INSIGHTS_DASHBOARD.EFFICIENCY,
    [CONST.INSIGHTS.DASHBOARD.COMPLIANCE]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.FLAT_NAV_INSIGHTS_DASHBOARD.COMPLIANCE,
};

/** Lists the dashboards the user can open and positions the indicator of the one on screen. */
function FlatNavInsightsSubnav({dashboardIDs, activeDashboardID, isVisible}: FlatNavInsightsSubnavProps) {
    const {translate} = useLocalize();
    const getSignedInLinkRoute = useSignedInLinkRoute();
    const {singleExecution} = useSingleExecution();
    const items = dashboardIDs.map((dashboardID) => ({
        key: dashboardID,
        dashboardID,
    }));

    return (
        <FlatNavSubnavContainer
            isVisible={isVisible}
            activeRowTop={getFlatNavSubnavActiveRowTop(items, activeDashboardID, FLAT_NAV_SUBNAV_ITEM_HEIGHT)}
        >
            {items.map(({key, dashboardID}) => (
                <FlatNavSubnavItem key={key}>
                    <FlatNavSubnavItem.Link
                        label={translate(INSIGHTS_DASHBOARD_SPECS[dashboardID].labelKey)}
                        isSelected={dashboardID === activeDashboardID}
                        sentryLabel={DASHBOARD_SENTRY_LABELS[dashboardID]}
                        onPress={singleExecution(() => {
                            if (dashboardID !== activeDashboardID) {
                                startInsightsDashboardContentLoadSpan();
                            }
                            Navigation.navigate(ROUTES.INSIGHTS.getRoute(dashboardID));
                        })}
                        linkRoute={getSignedInLinkRoute(ROUTES.INSIGHTS.getRoute(dashboardID))}
                    />
                </FlatNavSubnavItem>
            ))}
        </FlatNavSubnavContainer>
    );
}

export default FlatNavInsightsSubnav;
