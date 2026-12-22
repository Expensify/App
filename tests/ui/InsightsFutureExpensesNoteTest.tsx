import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import useIsSpendTabHidden from '@components/Navigation/FlatNavigationBar/useIsSpendTabHidden';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';

import InsightsFutureExpensesNote from '@pages/Insights/charts/InsightsFutureExpensesNote';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/Navigation/FlatNavigationBar/useIsSpendTabHidden', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));

const FILTERS: InsightsFilters = {
    date: {from: '2026-01-01', to: '2026-12-31'},
    groupBy: CONST.SEARCH.GROUP_BY.MONTH,
    groupCurrency: CONST.CURRENCY.USD,
    policyIDs: [],
};

describe('InsightsFutureExpensesNote', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);
    });

    it.each([
        {isSpendTabHidden: true, expectedSearchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES},
        {isSpendTabHidden: false, expectedSearchKey: null},
    ])('opens the future expenses with the search key $expectedSearchKey when isSpendTabHidden is $isSpendTabHidden', async ({isSpendTabHidden, expectedSearchKey}) => {
        // Given expenses by month, whose query alone matches a search that no flat nav section lists
        jest.mocked(useIsSpendTabHidden).mockReturnValue(isSpendTabHidden);
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
                <InsightsFutureExpensesNote
                    futureExpenses={{count: 1, total: 10000, currency: CONST.CURRENCY.USD}}
                    asOfDate="2026-06-15"
                    filters={FILTERS}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user opens them
        fireEvent.press(screen.getByText('View'), {preventDefault: jest.fn()});

        // Then only flat navigation names the Expenses search, so the navigation bar highlights the Expenses section
        const route = String(jest.mocked(Navigation.navigate).mock.lastCall?.[0]);
        expect(new URLSearchParams(route.slice(route.indexOf('?') + 1)).get('searchKey')).toBe(expectedSearchKey);
    });
});
