import {render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {openPolicyTagsPage} from '@libs/actions/Policy/Tag';
import {INSIGHTS_CHART_STATE} from '@libs/resolveInsightsChartData';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import InsightsSectionContent from '@pages/home/InsightsSection/InsightsSectionContent';
import useInsightData from '@pages/home/InsightsSection/useInsightData';
import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';
import {buildInsightsQueryString} from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {View} from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/actions/Policy/Tag', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Policy/Tag'),
    openPolicyTagsPage: jest.fn(),
}));
jest.mock('@libs/DeviceCapabilities', () => ({canUseTouchScreen: jest.fn(() => false)}));
jest.mock('@components/Search/SearchChartView', () => jest.fn(() => null));
jest.mock('@components/WidgetHeaderMenu', () => jest.fn(() => null));
jest.mock('@components/WidgetContainer', () => {
    const {View: MockView} = jest.requireActual<{View: typeof View}>('react-native');
    return ({titleContent, children}: React.PropsWithChildren<{titleContent?: React.ReactNode}>) => (
        <MockView testID="insightsWidget">
            {titleContent}
            {children}
        </MockView>
    );
});
jest.mock('@pages/home/InsightsSection/InsightTitleDropdown', () => jest.fn(() => null));
jest.mock('@pages/home/InsightsSection/useInsightData', () => ({__esModule: true, default: jest.fn()}));

const mockUseInsightData = jest.mocked(useInsightData);

const SPEND_SEARCH_KEY = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND].searchKey;

function renderInsightsSection() {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <InsightsSectionContent />
        </ComposeProviders>,
    );
    return waitForBatchedUpdatesWithAct();
}

/** Saves the Spend dashboard's Compare mode the way the Insights page saves it */
function saveCompare(compare: typeof CONST.SEARCH.COMPARE.AVERAGE | undefined) {
    return Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {
        [SPEND_SEARCH_KEY]: {query: buildInsightsQueryString({...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.SPEND], compare, groupCurrency: CONST.CURRENCY.USD})},
    });
}

describe('InsightsSectionContent', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(() => {
        jest.clearAllMocks();
        mockUseInsightData.mockReturnValue({
            queryJSON: buildSearchQueryJSON('type:expense group-by:tag'),
            groupBy: CONST.SEARCH.GROUP_BY.TAG,
            view: CONST.SEARCH.VIEW.PIE,
            data: [],
            comparison: undefined,
            state: INSIGHTS_CHART_STATE.READY,
            shouldShowRunningTotal: false,
            trackedFrom: undefined,
            today: '2026-12-07',
            retry: jest.fn(),
        });
    });

    afterEach(() => Onyx.clear());

    it('does not request tag lists for the workspaces in scope', async () => {
        // Given an admin of several tags-enabled workspaces, which is when the Spend insights can group by tag
        await Onyx.set(ONYXKEYS.SESSION, {email: 'admin@example.com', accountID: 1});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}A1`, {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: 'A1', role: CONST.POLICY.ROLE.ADMIN, areTagsEnabled: true});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}B2`, {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), id: 'B2', role: CONST.POLICY.ROLE.ADMIN, areTagsEnabled: true});

        // When Home renders its insight widget
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <InsightsSectionContent />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the widget shows without a tag list read per workspace, since Home has no tag level picker to fill and
        // one read per workspace on every Home load is too costly for accounts with thousands of workspaces
        expect(screen.getByTestId('insightsWidget')).toBeTruthy();
        expect(openPolicyTagsPage).not.toHaveBeenCalled();
    });

    it('names the previous period in the subtitle when the Spend dashboard compares against it', async () => {
        // Given the Spend dashboard's default filters, which compare this month with the previous one

        // When Home renders its insight widget
        await renderInsightsSection();

        // Then the subtitle says what the lighter line stands for, since Home has no Compare pill
        expect(screen.getByText('This month vs previous period')).toBeTruthy();
    });

    it('names the average in the subtitle when the Spend dashboard compares against it', async () => {
        // Given the Spend dashboard saved with Compare set to Average
        await saveCompare(CONST.SEARCH.COMPARE.AVERAGE);

        // When Home renders its insight widget
        await renderInsightsSection();

        // Then the subtitle says the lighter line is the average
        expect(screen.getByText('This month vs average')).toBeTruthy();
    });

    it('shows only the date in the subtitle when the Spend dashboard compares nothing', async () => {
        // Given the Spend dashboard saved with Compare off
        await saveCompare(undefined);

        // When Home renders its insight widget
        await renderInsightsSection();

        // Then the subtitle names the date range alone, since nothing is drawn to compare against
        expect(screen.getByText('This month')).toBeTruthy();
    });
});
