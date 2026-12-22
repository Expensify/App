/** Verifies the expense searches behind a Compliance chart point. */
import {render, waitFor} from '@testing-library/react-native';

import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {InsightsDetailsParamList} from '@libs/Navigation/types';
import {buildSearchQueryJSON, getFilterFromQuery} from '@libs/SearchQueryUtils';

import InsightsDetailsPage from '@pages/Insights/details/InsightsDetailsPage';
import InsightsTopExpenses from '@pages/Insights/details/InsightsTopExpenses';
import useInsightsTopExpenses from '@pages/Insights/details/useInsightsTopExpenses';
import useRequestInsightsDetails from '@pages/Insights/details/useRequestInsightsDetails';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';

jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock('@components/Header', () => Object.assign(() => null, {BackButton: () => null, Title: () => null}));
jest.mock(
    '@components/ScrollView',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock('@components/BlockingViews/FullPageNotFoundView', () => jest.fn(() => null));
jest.mock('@pages/Insights/details/InsightsBiggestChanges', () => jest.fn(() => null));
jest.mock('@pages/Insights/details/InsightsTopExpenses', () => jest.fn(() => null));
jest.mock('@pages/Insights/details/useInsightsTopExpenses', () => jest.fn(() => ({expenses: [], violationsByTransactionID: undefined, state: 'loading'})));
jest.mock('@pages/Insights/details/useRequestInsightsDetails', () => jest.fn(() => ({requestDetails: jest.fn(), requestBiggestChanges: jest.fn()})));

const member = {
    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
    role: CONST.POLICY.ROLE.USER,
};
const admin = {
    ...createRandomPolicy(2, CONST.POLICY.TYPE.CORPORATE),
    role: CONST.POLICY.ROLE.ADMIN,
};
const auditor = {
    ...createRandomPolicy(3, CONST.POLICY.TYPE.CORPORATE),
    role: CONST.POLICY.ROLE.AUDITOR,
};
const archived = {
    ...createRandomPolicy(4, CONST.POLICY.TYPE.CORPORATE),
    role: CONST.POLICY.ROLE.ADMIN,
    archivedDate: '2026-11-01',
};
const pendingDelete = {
    ...createRandomPolicy(5, CONST.POLICY.TYPE.CORPORATE),
    role: CONST.POLICY.ROLE.ADMIN,
    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
};
const navigation = createMock<PlatformStackScreenProps<InsightsDetailsParamList, typeof SCREENS.INSIGHTS_DETAILS>['navigation']>({});
const septemberPoint = {
    dashboardID: CONST.INSIGHTS.DASHBOARD.COMPLIANCE,
    graphKey: CONST.INSIGHTS.GRAPH.VIOLATIONS_OVER_TIME,
    item: '2026-09-01',
    end: '2026-09-30',
};

describe('Compliance Details workspace scope', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.mergeCollection(
            ONYXKEYS.COLLECTION.POLICY,
            Object.fromEntries([member, admin, auditor, archived, pendingDelete].map((policy) => [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy])),
        );
    });

    it.each([
        {selection: [], expected: [admin.id, auditor.id, archived.id, pendingDelete.id].sort()},
        {selection: [member.id, auditor.id], expected: [auditor.id]},
        {selection: [admin.id, archived.id, pendingDelete.id], expected: [admin.id, archived.id, pendingDelete.id].sort()},
    ])('limits the flagged expenses and View all to eligible workspaces for selection $selection', async ({selection, expected}) => {
        // Given flagged expenses visible to Search in member-only workspaces, which the chart doesn't count, and in archived ones the user can see in full, which it does
        const policyFilter = selection.length ? ` policyID:${selection.join(',')}` : '';
        await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {
            [CONST.INSIGHTS.SEARCH_KEY.COMPLIANCE]: {query: `groupBy:month date:last-12-months${policyFilter}`},
        });

        // When the September point opens its Details panel
        render(
            <InsightsDetailsPage
                route={{key: 'details', name: SCREENS.INSIGHTS_DETAILS, params: septemberPoint}}
                navigation={navigation}
            />,
        );

        // Then the flagged expenses request and View all only search the eligible workspaces, so they list what the chart counted
        await waitFor(() => expect(InsightsTopExpenses).toHaveBeenCalled());
        const requested = jest.mocked(useRequestInsightsDetails).mock.lastCall?.[1];
        const shown = jest.mocked(InsightsTopExpenses).mock.lastCall?.[0];
        const viewAll = buildSearchQueryJSON(shown?.viewAllQuery ?? '');
        for (const query of [requested, viewAll]) {
            expect(getFilterFromQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID).value).toEqual(expected);
            expect(query?.inputQuery).toContain('has:submitted-violation');
        }
        expect(jest.mocked(useInsightsTopExpenses).mock.lastCall?.[0]?.hash).toBe(requested?.hash);
        expect(shown?.snapshotHash).toBe(requested?.hash);
    });

    it('shows not found instead of searching every workspace when none in scope is eligible', async () => {
        // Given only a member-only workspace is selected, which the chart doesn't count
        await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {
            [CONST.INSIGHTS.SEARCH_KEY.COMPLIANCE]: {query: `groupBy:month date:last-12-months policyID:${member.id}`},
        });

        // When the September point opens its Details panel
        render(
            <InsightsDetailsPage
                route={{key: 'details', name: SCREENS.INSIGHTS_DETAILS, params: septemberPoint}}
                navigation={navigation}
            />,
        );

        // Then no expenses are requested, since an empty scope would fall back to Search's default of every workspace
        await waitFor(() => expect(FullPageNotFoundView).toHaveBeenCalled());
        expect(jest.mocked(useRequestInsightsDetails).mock.calls.every(([, query]) => !query)).toBe(true);
        expect(InsightsTopExpenses).not.toHaveBeenCalled();
    });
});
