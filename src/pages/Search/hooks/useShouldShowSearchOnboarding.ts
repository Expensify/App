/**
 * Tells whether the empty Search view should show onboarding for reports or expenses instead of the plain "no results" state.
 * On Search the reads come from the current snapshot, so onboarding shows when nothing the query could list is left in it.
 */
import type {SearchQueryJSON} from '@components/Search/types';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';

import isDefaultOwnQuery from '@libs/SearchOwnQueryUtils';
import {isDefaultExpenseReportsQuery, isDefaultExpensesQuery} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

const hasTransactionsSelector = (transactions: OnyxCollection<Transaction>) =>
    Object.values(transactions ?? {}).some((transaction) => transaction?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

const hasExpenseReportsSelector = (reports: OnyxCollection<Report>) =>
    Object.values(reports ?? {}).some((report) => report?.type === CONST.REPORT.TYPE.EXPENSE && report?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

function useShouldShowSearchOnboarding(queryJSON?: SearchQueryJSON) {
    const {accountID} = useCurrentUserPersonalDetails();

    // The server applies the From filter, so My reports and My expenses snapshots hold only the user's own rows.
    const isReportsOnboardingQuery = !!queryJSON && (isDefaultExpenseReportsQuery(queryJSON) || isDefaultOwnQuery(queryJSON, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, accountID));
    const isExpensesOnboardingQuery = !!queryJSON && (isDefaultExpensesQuery(queryJSON) || isDefaultOwnQuery(queryJSON, CONST.SEARCH.DATA_TYPES.EXPENSE, accountID));

    const shouldShowReportsOnboardingSelector = (reports: OnyxCollection<Report>) => isReportsOnboardingQuery && !hasExpenseReportsSelector(reports);
    const [shouldShowReportsOnboarding] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: shouldShowReportsOnboardingSelector,
    });
    const shouldShowExpensesOnboardingSelector = (transactions: OnyxCollection<Transaction>) => isExpensesOnboardingQuery && !hasTransactionsSelector(transactions);
    const [shouldShowExpensesOnboarding] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION, {selector: shouldShowExpensesOnboardingSelector});

    return {shouldShowReportsOnboarding, shouldShowExpensesOnboarding};
}

export default useShouldShowSearchOnboarding;
