/** Verifies the expense searches behind a Compliance chart point. */
import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {InsightsDetailsParamList} from '@libs/Navigation/types';
import {buildSearchQueryJSON, getFilterFromQuery} from '@libs/SearchQueryUtils';

import InsightsDetailsPage from '@pages/Insights/details/InsightsDetailsPage';
import InsightsTopExpenses from '@pages/Insights/details/InsightsTopExpenses';
import useInsightsTopExpenses from '@pages/Insights/details/useInsightsTopExpenses';
import useRequestInsightsDetails from '@pages/Insights/details/useRequestInsightsDetails';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import {mergePersonalDetailsList} from '../utils/PersonalDetailsTestUtils';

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

const SUBMITTER_ACCOUNT_ID = 1;

describe('Compliance Details Breakdown', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${admin.id}`, admin);
        await mergePersonalDetailsList({[SUBMITTER_ACCOUNT_ID]: {accountID: SUBMITTER_ACCOUNT_ID, displayName: 'Submitter'}});
        await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {
            [CONST.INSIGHTS.SEARCH_KEY.COMPLIANCE]: {query: 'groupBy:month date>=2026-09-01 date<=2026-10-31'},
        });
    });

    it.each([
        {name: 'the Date range', narrowing: {}, expectedPeriod: {}},
        {
            name: 'the one period',
            narrowing: {start: '2026-09-01', end: '2026-09-30', period: CONST.SEARCH.GROUP_BY.MONTH},
            expectedPeriod: {periodStart: '2026-09-01', periodEnd: '2026-09-30', periodGroupBy: CONST.SEARCH.GROUP_BY.MONTH},
        },
    ])('opens a Breakdown row for $name the panel covers', async ({narrowing, expectedPeriod}) => {
        // Given a submitter's Details panel on Violations by submitter, with September and October selected
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const params = {dashboardID: CONST.INSIGHTS.DASHBOARD.COMPLIANCE, graphKey: CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_SUBMITTER, item: String(SUBMITTER_ACCOUNT_ID), ...narrowing};
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <InsightsDetailsPage
                    route={{key: 'details', name: SCREENS.INSIGHTS_DETAILS, params}}
                    navigation={navigation}
                />
            </ComposeProviders>,
        );
        await waitFor(() => expect(jest.mocked(useRequestInsightsDetails).mock.lastCall?.[0]).toBeDefined());
        const hash = jest.mocked(useRequestInsightsDetails).mock.lastCall?.[0]?.hash;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.INSIGHTS_DETAILS}${hash}`, {
            breakdown: {groupBy: CONST.SEARCH.GROUP_BY.VIOLATION, items: [{violation: CONST.VIOLATIONS.RECEIPT_REQUIRED, count: 2, shareOfTotal: 100}]},
        });

        // When a violation type in their Breakdown is pressed
        fireEvent.press(await screen.findByText('Receipt required'));

        // Then its panel covers what this panel covers, so violations only in September still show up there
        expect(navigate).toHaveBeenCalledWith(
            ROUTES.INSIGHTS_DETAILS.getRoute({
                dashboardID: CONST.INSIGHTS.DASHBOARD.COMPLIANCE,
                graphKey: CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS,
                itemKey: CONST.VIOLATIONS.RECEIPT_REQUIRED,
                ...expectedPeriod,
                violationStage: CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED,
            }),
        );
    });
});
