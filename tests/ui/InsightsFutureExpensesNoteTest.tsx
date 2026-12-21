import {render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import InsightsFutureExpensesNote from '@pages/Insights/charts/InsightsFutureExpensesNote';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import currencyList from '../unit/currencyList.json';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const FILTERS: InsightsFilters = {date: {from: '2026-01-01', to: '2026-03-31'}, policyIDs: [], groupBy: CONST.SEARCH.GROUP_BY.MONTH, groupCurrency: CONST.CURRENCY.USD};

function buildNote(shouldShow: boolean) {
    return (
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <InsightsFutureExpensesNote
                futureExpenses={{count: 2, total: 5000, currency: CONST.CURRENCY.USD}}
                asOfDate="2026-03-15"
                filters={FILTERS}
                shouldShow={shouldShow}
            />
        </ComposeProviders>
    );
}

describe('InsightsFutureExpensesNote', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
        await waitForBatchedUpdatesWithAct();
    });

    afterAll(() => Onyx.clear());

    it('removes its link once the note has faded out', async () => {
        // Given a note with future expenses on screen
        const {rerender} = render(buildNote(true));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('View')).toBeOnTheScreen();

        // When the future expenses go away
        rerender(buildNote(false));
        await waitForBatchedUpdatesWithAct();

        // Then the link is gone too, so it can't be reached with the keyboard while hidden
        expect(screen.queryByText('View', {includeHiddenElements: true})).not.toBeOnTheScreen();
    });
});
