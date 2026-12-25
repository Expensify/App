import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import CardSelector from '@components/Search/FilterComponents/CardSelector';

import Navigation from '@libs/Navigation/Navigation';
import {buildFilterFormValuesFromQuery, buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';
import QuickSpendInsights from '@pages/Insights/QuickSpendInsights';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type QuickSpendData from '@src/types/onyx/QuickSpendInsights';
import type {QuickSpendTotals} from '@src/types/onyx/QuickSpendInsights';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import currencyList from '../unit/currencyList.json';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/Navigation');

const EMPTY_TOTALS: QuickSpendTotals = {
    total: 0,
    expensifyCard: 0,
    otherCard: 0,
    reimbursable: 0,
    excluded: 0,
    distance: 0,
    billable: 0,
    flight: 0,
    hotel: 0,
    car: 0,
    train: 0,
    foreign: 0,
    uncategorized: 0,
    travelCount: 0,
    uncategorizedCount: 0,
    distanceCount: 0,
    distanceMembers: 0,
    miles: 0,
    kilometers: 0,
    topWorkspace: 0,
};

const QUICK_SPEND_DATA: QuickSpendData = {
    currency: CONST.CURRENCY.USD,
    start: '2026-11-01',
    end: '2026-11-30',
    totals: {
        current: {...EMPTY_TOTALS, total: 12000, expensifyCard: 6000, reimbursable: 4000, excluded: 2000, uncategorized: 600, uncategorizedCount: 1},
        previous: EMPTY_TOTALS,
    },
    bucketCount: 6,
    daysPerBucket: 5,
    distanceBuckets: {},
    currencyCount: 1,
    currencies: [],
    workspaceCount: 1,
    workspaces: [],
};
const FILTERS = {...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.SPEND], groupCurrency: QUICK_SPEND_DATA.currency};

function Providers({children}: React.PropsWithChildren) {
    return (
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <NavigationContainer>{children}</NavigationContainer>
        </ComposeProviders>
    );
}

beforeAll(async () => {
    Onyx.init({keys: ONYXKEYS});
    await Onyx.multiSet({[ONYXKEYS.CURRENCY_LIST]: currencyList, [ONYXKEYS.IS_SEARCH_FILTERS_CARD_DATA_LOADED]: true});
    await waitForBatchedUpdatesWithAct();
});

afterAll(() => Onyx.clear());

it('keeps the tiles visible while waiting for Average history', async () => {
    // Given the user selects Average and only the current and previous periods are cached
    const filters = {...FILTERS, compare: CONST.SEARCH.COMPARE.AVERAGE};
    const {rerender} = render(
        <QuickSpendInsights
            data={QUICK_SPEND_DATA}
            filters={filters}
        />,
        {wrapper: Providers},
    );
    await waitForBatchedUpdatesWithAct();
    expect(screen.getByText('of spend on company cards')).toBeOnTheScreen();
    expect(screen.queryByText(/avg month/)).not.toBeOnTheScreen();

    // When the history arrives, then the tile shows the monthly average.
    rerender(
        <QuickSpendInsights
            data={{...QUICK_SPEND_DATA, totals: {...QUICK_SPEND_DATA.totals, history: EMPTY_TOTALS}, historyMonths: 3, historyDays: 92, averageCardShare: 0.42}}
            filters={filters}
        />,
    );
    expect(screen.getByText('42% avg month')).toBeOnTheScreen();
});

it('lets users clear the No card filter from the excluded spend link', async () => {
    // Given card and uncategorized spend qualify on a dashboard that hasn't requested Average
    const {rerender} = render(
        <QuickSpendInsights
            data={QUICK_SPEND_DATA}
            filters={FILTERS}
        />,
        {wrapper: Providers},
    );
    await waitForBatchedUpdatesWithAct();

    // When the user follows View and opens the card filter for that Search query
    fireEvent.press(screen.getByRole(CONST.ROLE.LINK, {name: 'View'}), {preventDefault: jest.fn()});
    const route = jest.mocked(Navigation.navigate).mock.lastCall?.[0];
    expect(route).toEqual(expect.stringContaining('search?q='));
    const query = buildSearchQueryJSON(new URL(route ?? '', 'https://example.com').searchParams.get('q') ?? '');
    if (!query) {
        throw new Error('Expected a valid Search query');
    }
    const filters = buildFilterFormValuesFromQuery(query, {}, currencyList, undefined, undefined, {}, {});
    const onChange = jest.fn();
    rerender(
        <CardSelector
            value={filters[CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID]}
            onChange={onChange}
        />,
    );

    // Then No card is shown as a selection the user can remove
    fireEvent.press(screen.getByText('No card'), {nativeEvent: {}, preventDefault: jest.fn()});
    expect(onChange).toHaveBeenCalledWith([]);
});
