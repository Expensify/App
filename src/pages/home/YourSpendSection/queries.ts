import {buildQueryStringFromFilterFormValues} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import FILTER_KEYS from '@src/types/form/SearchAdvancedFiltersForm';

function get30DaysAgoDateString(): string {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - 30);
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function buildAwaitingApprovalQuery(accountID: number, policyIDs: string[]): string {
    return buildQueryStringFromFilterFormValues({
        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
        status: [CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING],
        from: [String(accountID)],
        reimbursable: CONST.SEARCH.BOOLEAN.YES,
        // Limit to the user's workspaces so IOU and personal expenses aren't counted.
        ...(policyIDs.length > 0 ? {[FILTER_KEYS.POLICY_ID]: policyIDs} : {}),
    });
}

function buildRepaidLast30DaysQuery(accountID: number): string {
    return buildQueryStringFromFilterFormValues({
        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
        status: [CONST.SEARCH.STATUS.EXPENSE.PAID],
        from: [String(accountID)],
        reimbursable: CONST.SEARCH.BOOLEAN.YES,
        [FILTER_KEYS.DATE_AFTER]: get30DaysAgoDateString(),
    });
}

// Personal cards sit under "Reimbursements", so they count only the spend the member gets paid back for.
function getReimbursableFilter(isReimbursableOnly: boolean) {
    return isReimbursableOnly ? {reimbursable: CONST.SEARCH.BOOLEAN.YES} : {};
}

// Same filters as each card's own stat, so "View all" covers the spend of the cards Home leaves out.
function buildCardsViewAllQuery(accountID: number, cardIDs: number[], isReimbursableOnly: boolean): string {
    return buildQueryStringFromFilterFormValues({
        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
        from: [String(accountID)],
        cardID: cardIDs.map(String),
        ...getReimbursableFilter(isReimbursableOnly),
        [FILTER_KEYS.DATE_AFTER]: get30DaysAgoDateString(),
    });
}

function buildRecentCardTransactionsQuery(accountID: number, cardID: number, isReimbursableOnly: boolean): string {
    return buildCardsViewAllQuery(accountID, [cardID], isReimbursableOnly);
}

// Not filtered to reimbursable spend: each card group also carries its `reimbursableTotal`, so this one search feeds
// both the company cards and the personal cards.
function buildCardGroupQuery(accountID: number): string {
    return buildQueryStringFromFilterFormValues({
        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
        from: [String(accountID)],
        [FILTER_KEYS.DATE_AFTER]: get30DaysAgoDateString(),
        groupBy: CONST.SEARCH.GROUP_BY.CARD,
    });
}

export {buildAwaitingApprovalQuery, buildRepaidLast30DaysQuery, buildRecentCardTransactionsQuery, buildCardsViewAllQuery, buildCardGroupQuery};
