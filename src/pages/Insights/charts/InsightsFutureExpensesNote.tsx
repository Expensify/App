/** Note on Spend over time saying how much spend dated after today the dashboard leaves out, with a link to those expenses on the Spend page. */
import useIsSpendTabHidden from '@components/Navigation/FlatNavigationBar/useIsSpendTabHidden';
import TextLink from '@components/TextLink';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';

import Navigation from '@libs/Navigation/Navigation';

import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import {buildFutureExpensesQueryString} from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {InsightsFutureExpenses} from '@src/types/onyx';

import React from 'react';

import InsightsChartNote from './InsightsChartNote';

type InsightsFutureExpensesNoteProps = {
    /** Expenses in the date range dated after `asOfDate`, which the charts leave out */
    futureExpenses: InsightsFutureExpenses;

    /** Last day the charts count expenses through */
    asOfDate: string;

    /** Page-level filters, whose date range and workspaces the Spend page is opened with */
    filters: InsightsFilters;
};

function InsightsFutureExpensesNote({futureExpenses, asOfDate, filters}: InsightsFutureExpensesNoteProps) {
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const isSpendTabHidden = useIsSpendTabHidden();

    const openFutureExpenses = () => {
        // Grouped by month, the query matches a search that no flat nav section lists. The Expenses key keeps the page in the Expenses section.
        const searchKey = isSpendTabHidden ? CONST.SEARCH.SEARCH_KEYS.EXPENSES : undefined;
        Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: buildFutureExpensesQueryString(filters, asOfDate), searchKey}));
    };

    return (
        <InsightsChartNote>
            {translate('insightsPage.futureExpensesNotShown', convertToDisplayString(futureExpenses.total, futureExpenses.currency))}{' '}
            <TextLink
                variant="label"
                onPress={openFutureExpenses}
                sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.FUTURE_EXPENSES_VIEW}
            >
                {translate('common.view')}
            </TextLink>
        </InsightsChartNote>
    );
}

export default InsightsFutureExpensesNote;
