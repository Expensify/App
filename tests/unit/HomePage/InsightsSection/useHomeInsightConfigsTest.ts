import {renderHook} from '@testing-library/react-native';

import useHomeInsightConfigs from '@pages/home/InsightsSection/useHomeInsightConfigs';
import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';
import {buildInsightsQueryString} from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../../utils/collections/policies';
import waitForBatchedUpdates from '../../../utils/waitForBatchedUpdates';

const SPEND_SEARCH_KEY = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND].searchKey;

describe('useHomeInsightConfigs', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('reports the default date preset when no Insights filters are saved', async () => {
        // Given a user who has never changed the Insights Date filter
        await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {});
        await waitForBatchedUpdates();

        // When Home resolves its insights
        const {result} = renderHook(() => useHomeInsightConfigs());
        await waitForBatchedUpdates();

        // Then the widget's subtitle names the default range the charts already query
        expect(result.current.filters.date).toEqual(DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.SPEND].date);
    });

    it('reports the date saved on the Insights page', async () => {
        // Given a Spend dashboard saved on a custom range
        const date = {from: '2026-09-01', to: '2026-10-15'};
        await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {
            [SPEND_SEARCH_KEY]: {query: buildInsightsQueryString({...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.SPEND], date, groupCurrency: CONST.CURRENCY.USD})},
        });
        await waitForBatchedUpdates();

        // When Home resolves its insights
        const {result} = renderHook(() => useHomeInsightConfigs());
        await waitForBatchedUpdates();

        // Then the widget's subtitle names the saved range, since Home's charts share it
        expect(result.current.filters.date).toEqual(date);
    });

    it('does not re-render when a workspace update leaves the visible charts the same', async () => {
        // Given a workspace with tags enabled, so Home offers its tag chart
        const policyID = 'A1';
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: policyID, areTagsEnabled: true});
        await waitForBatchedUpdates();
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount++;
            return useHomeInsightConfigs();
        });
        await waitForBatchedUpdates();
        const configsAfterMount = result.current.configs;
        const renderCountAfterMount = renderCount;

        // When the workspace is renamed
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {name: 'Renamed workspace'});
        await waitForBatchedUpdates();

        // Then Home does not re-render, because the hook only reads which charts the workspaces make visible
        expect(renderCount).toBe(renderCountAfterMount);
        expect(result.current.configs).toBe(configsAfterMount);
    });

    it('offers the tag chart once a workspace enables tags', async () => {
        // Given a workspace with tags disabled
        const policyID = 'A1';
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: policyID, areTagsEnabled: false});
        await waitForBatchedUpdates();
        const {result} = renderHook(() => useHomeInsightConfigs());
        await waitForBatchedUpdates();
        const hasTagChart = () => result.current.configs.some((config) => config.chart.graphKey === CONST.INSIGHTS.GRAPH.TOP_TAGS);
        expect(hasTagChart()).toBe(false);

        // When the workspace enables tags
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {areTagsEnabled: true});
        await waitForBatchedUpdates();

        // Then Home offers the tag chart, because the visible charts follow the workspaces
        expect(hasTagChart()).toBe(true);
    });
});
