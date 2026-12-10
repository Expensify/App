/** The top bar of the Insights dashboard on mobile: the dashboard switcher is the title, followed by search and help. */
import TopBar from '@components/Navigation/TopBar';

import type {InsightsDashboardID} from '@src/types/onyx';

import React from 'react';

import InsightsDashboardSwitcher from './InsightsDashboardSwitcher';

type InsightsMobileTopBarProps = {
    /** Dashboard the route currently displays */
    activeDashboardID: InsightsDashboardID;

    /** Dashboards the user can switch between */
    dashboardIDs: InsightsDashboardID[];
};

function InsightsMobileTopBar({activeDashboardID, dashboardIDs}: InsightsMobileTopBarProps) {
    return (
        <TopBar.Root>
            <TopBar.Breadcrumb>
                <InsightsDashboardSwitcher
                    activeDashboardID={activeDashboardID}
                    dashboardIDs={dashboardIDs}
                />
            </TopBar.Breadcrumb>
            <TopBar.Actions shouldDisplayHelpButton />
        </TopBar.Root>
    );
}

export default InsightsMobileTopBar;
