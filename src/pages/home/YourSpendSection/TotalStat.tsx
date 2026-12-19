/**
 * A total in the Reimbursements section, such as the amount awaiting approval. Shows a skeleton while the total loads.
 */
import {useCurrencyListActions} from '@hooks/useCurrencyList';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';

import type {YourSpendRowState, YourSpendRowTotals} from './useYourSpendData';

import SpendStat from './SpendStat';
import {YOUR_SPEND_ROW_STATE} from './useYourSpendData';

type TotalStatProps = WithRequiredSentryLabel & {
    /** Distinguishes the totals in test IDs, e.g. `approval` */
    id: string;

    state: YourSpendRowState;

    totals: YourSpendRowTotals;

    label: string;

    /** Greys the amount when a queued offline change may have made it stale */
    isStale: boolean;

    /** Search query opened when the stat is pressed */
    query: string;
};

function TotalStat({id, state, totals, label, isStale, query, sentryLabel}: TotalStatProps) {
    const {convertToDisplayString} = useCurrencyListActions();
    const testID = `your-spend-${id}-row`;

    if (state === YOUR_SPEND_ROW_STATE.LOADING) {
        return <SpendStat.Skeleton testID={`${testID}-skeleton`} />;
    }

    const amount = totals.total !== undefined ? convertToDisplayString(totals.total, totals.currency) : undefined;

    return (
        <SpendStat.Root
            testID={testID}
            sentryLabel={sentryLabel}
            accessibilityLabel={amount ? `${label}, ${amount}` : label}
            onPress={() => Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}))}
        >
            <SpendStat.Label text={label} />
            {amount !== undefined && (
                <SpendStat.Amount
                    text={amount}
                    isStale={isStale}
                />
            )}
        </SpendStat.Root>
    );
}

export default TotalStat;
