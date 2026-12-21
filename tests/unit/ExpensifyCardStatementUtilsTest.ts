import {
    getExpensifyCardSettlementsCSVParams,
    getExpensifyCardStatementParamsFromFeed,
    getExpensifyCardStatementSelection,
    isExpensifyCardStatementSearch,
} from '@libs/ExpensifyCardStatementUtils';

import type {QueryFilter, SearchQueryJSON, SelectedTransactions} from '@src/components/Search/types';
import CONST from '@src/CONST';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import {makeSearchData, makeSelectedTransaction, makeSettlementGroup, makeSettlementSelection} from '../utils/ExpensifyCardStatementTestUtils';

// Mirrors how production turns a selection into download params (useSearchBulkActions.exportExpensifyCardStatementPDF):
// the export is only offered for a single feed, otherwise the multi-feed alert is shown instead.
function getStatementParamsForExport(queryJSON: SearchQueryJSON, selectedTransactions: SelectedTransactions, searchData: SearchResultDataType) {
    const selection = getExpensifyCardStatementSelection(queryJSON, selectedTransactions, {}, searchData);
    const feed = selection && !selection.hasMultipleFeeds ? selection.feeds.at(0) : undefined;
    return feed ? getExpensifyCardStatementParamsFromFeed(feed) : undefined;
}

// Default statement view: no workspace filter, so the statement is the whole (unscoped) settlement.
const expensifyCardStatementQueryJSON: SearchQueryJSON = {
    inputQuery: 'type:expense withdrawal-type:expensify-card withdrawn>=2026-05-01 withdrawn<=2026-05-31 groupBy:withdrawal-id',
    hash: 67890,
    recentSearchHash: 67890,
    similarSearchHash: 67890,
    flatFilters: [
        {
            key: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE,
            filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD}],
        },
    ],
    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
    sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN,
    sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
    groupBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
    view: CONST.SEARCH.VIEW.TABLE,
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left: 'type', right: 'expense'},
};

// Workspace-filtered view: a single policyID: filter scopes the statement to that workspace.
const scopedQueryJSON: SearchQueryJSON = {
    ...expensifyCardStatementQueryJSON,
    inputQuery: 'type:expense policyID:policy1 withdrawal-type:expensify-card withdrawn>=2026-05-01 withdrawn<=2026-05-31 groupBy:withdrawal-id',
    flatFilters: [
        ...expensifyCardStatementQueryJSON.flatFilters,
        {
            key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
            filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'policy1'}],
        },
    ],
};

describe('ExpensifyCardStatementUtils', () => {
    it('identifies Expensify Card withdrawal-group searches', () => {
        expect(isExpensifyCardStatementSearch(expensifyCardStatementQueryJSON)).toBe(true);
        expect(isExpensifyCardStatementSearch({...expensifyCardStatementQueryJSON, groupBy: undefined})).toBe(false);
    });

    it('requires a positive, exclusive expensify-card withdrawal-type filter', () => {
        // Negated (NOT expensify-card) can show non-card withdrawal groups.
        const negated: SearchQueryJSON = {
            ...expensifyCardStatementQueryJSON,
            flatFilters: [
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE, filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD}]},
            ],
        };
        expect(isExpensifyCardStatementSearch(negated)).toBe(false);

        // Mixed with another withdrawal type can show reimbursement groups too.
        const mixed: SearchQueryJSON = {
            ...expensifyCardStatementQueryJSON,
            flatFilters: [
                {
                    key: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE,
                    filters: [
                        {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.WITHDRAWAL_TYPE.REIMBURSEMENT},
                        {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD},
                    ],
                },
            ],
        };
        expect(isExpensifyCardStatementSearch(mixed)).toBe(false);
    });

    it('hides the export when the search is filtered to multiple workspaces', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 2);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 2})});
        // policyID:A,B scopes the search to a subset of workspaces, which can't be honored as a statement scope.
        const multiPolicyQueryJSON: SearchQueryJSON = {
            ...expensifyCardStatementQueryJSON,
            flatFilters: [
                ...expensifyCardStatementQueryJSON.flatFilters,
                {
                    key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                    filters: [
                        {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'policy1'},
                        {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'policy2'},
                    ],
                },
            ],
        };

        expect(getExpensifyCardStatementSelection(multiPolicyQueryJSON, selectedTransactions, {}, searchData)).toBeUndefined();
    });

    it('hides the export when the search excludes a workspace (negated policyID filter)', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 2);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 2})});
        // -policyID:policy1 hides that workspace on screen, but an unscoped export would still include it, so the
        // statement would disagree with the rows. It cannot be scoped, so the export is hidden.
        const negatedPolicyQueryJSON: SearchQueryJSON = {
            ...expensifyCardStatementQueryJSON,
            flatFilters: [
                ...expensifyCardStatementQueryJSON.flatFilters,
                {
                    key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                    filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: 'policy1'}],
                },
            ],
        };

        expect(getExpensifyCardStatementSelection(negatedPolicyQueryJSON, selectedTransactions, {}, searchData)).toBeUndefined();
    });

    it('returns undefined when no selected transaction maps to a settlement group', () => {
        // A plain transaction key (not group_-prefixed) can't resolve to a settlement.
        const selectedTransactions: SelectedTransactions = {
            txn123: makeSelectedTransaction(),
        };

        expect(getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, {})).toBeUndefined();
    });

    it('includes a settlement selected directly by its row (collapsed, no loaded transactions)', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        // A collapsed row stores the group key itself, not individual transactions.
        const selectedTransactions: SelectedTransactions = {[groupKey]: makeSelectedTransaction({reportID: undefined})};
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 2})});

        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.feeds).toEqual([{policyID: undefined, feedCountry: 'US', fundID: 1, entryIDs: [123], canExportStatement: true}]);
    });

    it('hides the export when an expense is unchecked from a settlement still selected by its group key', () => {
        // Given a settlement of three checked from its header, which stands under its group key, with one of its expenses then unchecked from that check
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions: SelectedTransactions = {[groupKey]: makeSelectedTransaction({reportID: undefined})};
        const excludedTransactions: SelectedTransactions = {txn0: makeSelectedTransaction({groupKey, reportID: undefined})};
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 3})});

        // When the statement selection is read
        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, excludedTransactions, searchData);

        // Then the export is hidden, since the statement covers the whole settlement and would include the unchecked expense
        expect(selection).toBeUndefined();
    });

    it('keeps the export for a whole settlement when an expense is unchecked from another settlement that is not selected', () => {
        // Given one settlement selected by its group key, and an exclusion left over from a settlement that is not selected
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const otherGroupKey = `${CONST.SEARCH.GROUP_PREFIX}456`;
        const selectedTransactions: SelectedTransactions = {[groupKey]: makeSelectedTransaction({reportID: undefined})};
        const excludedTransactions: SelectedTransactions = {txn0: makeSelectedTransaction({groupKey: otherGroupKey, reportID: undefined})};
        const searchData = makeSearchData({
            [groupKey]: makeSettlementGroup({entryID: 123, count: 2}),
            [otherGroupKey]: makeSettlementGroup({entryID: 456, count: 2}),
        });

        // When the statement selection is read
        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, excludedTransactions, searchData);

        // Then only the selected settlement is exported, since the other one is not part of the selection at all
        expect(selection?.feeds).toEqual([{policyID: undefined, feedCountry: 'US', fundID: 1, entryIDs: [123], canExportStatement: true}]);
    });

    it("hides the export when only some of a settlement's transactions are selected", () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        // Only 1 of the settlement's 2 transactions is selected. The statement covers the whole settlement, so a
        // single-transaction selection must not enable it - that would export expenses the user did not select.
        const selectedTransactions = makeSettlementSelection(groupKey, 1);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 2})});

        expect(getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData)).toBeUndefined();
    });

    it('hides the export when one settlement is whole but another is only partially selected', () => {
        const wholeGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const partialGroupKey = `${CONST.SEARCH.GROUP_PREFIX}456`;
        // Settlement 123 fully selected, settlement 456 missing one transaction. A partial settlement narrows the
        // selection, so the action must disappear rather than silently exporting only the whole one.
        const selectedTransactions: SelectedTransactions = {
            ...makeSettlementSelection(wholeGroupKey, 2),
            ...makeSettlementSelection(partialGroupKey, 1),
        };
        const searchData = makeSearchData({
            [wholeGroupKey]: makeSettlementGroup({entryID: 123, count: 2}),
            [partialGroupKey]: makeSettlementGroup({entryID: 456, count: 2}),
        });

        expect(getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData)).toBeUndefined();
    });

    it('includes a settlement when all of its transactions are selected', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        // Every transaction in the (expanded) settlement is selected, so the whole settlement is selected.
        const selectedTransactions = makeSettlementSelection(groupKey, 2);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 2})});

        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.feeds).toEqual([{policyID: undefined, feedCountry: 'US', fundID: 1, entryIDs: [123], canExportStatement: true}]);
    });

    it('does not treat an unselected zero-count settlement as fully selected', () => {
        const selectedGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const zeroCountGroupKey = `${CONST.SEARCH.GROUP_PREFIX}456`;
        const selectedTransactions = makeSettlementSelection(selectedGroupKey, 1);
        // Only settlement 123 is selected. Settlement 456 has count 0 and nothing selected, so its "selected count
        // (0) >= count (0)" must not be read as fully selected, which would pull an unselected settlement into the export.
        const searchData = makeSearchData({
            [selectedGroupKey]: makeSettlementGroup({entryID: 123}),
            [zeroCountGroupKey]: makeSettlementGroup({entryID: 456, count: 0}),
        });

        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.feeds).toEqual([{policyID: undefined, feedCountry: 'US', fundID: 1, entryIDs: [123], canExportStatement: true}]);
    });

    it('scopes the statement to the workspace when a single policyID filter is applied', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 2);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 2})});

        const selection = getExpensifyCardStatementSelection(scopedQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.hasMultipleFeeds).toBe(false);
        expect(selection?.feeds).toEqual([{policyID: 'policy1', feedCountry: 'US', fundID: 1, entryIDs: [123], canExportStatement: true}]);

        const params = getStatementParamsForExport(scopedQueryJSON, selectedTransactions, searchData);
        expect(params).toEqual({
            policyID: 'policy1',
            feedCountry: 'US',
            entryIDs: [123],
        });
    });

    it('exports the whole settlement unscoped when no workspace filter is applied', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 2);
        // The settlement maps to a single workspace, but with no policyID filter we still export it unscoped.
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 2, policyID: 'policy1'})});

        const params = getStatementParamsForExport(expensifyCardStatementQueryJSON, selectedTransactions, searchData);
        expect(params).toEqual({policyID: undefined, feedCountry: 'US', entryIDs: [123]});
    });

    it('exports a cross-workspace settlement (no policyID) as the whole settlement', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 1);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, policyID: undefined})});

        // A settlement that spans workspaces has no single policyID, so it is exported unscoped (no policyID sent).
        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.hasMultipleFeeds).toBe(false);
        expect(selection?.feeds).toEqual([{policyID: undefined, feedCountry: 'US', fundID: 1, entryIDs: [123], canExportStatement: true}]);

        const params = getStatementParamsForExport(expensifyCardStatementQueryJSON, selectedTransactions, searchData);
        expect(params).toEqual({policyID: undefined, feedCountry: 'US', entryIDs: [123]});
    });

    it('groups same-feed settlements together even when they belong to different workspaces', () => {
        const firstGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const secondGroupKey = `${CONST.SEARCH.GROUP_PREFIX}456`;
        const selectedTransactions: SelectedTransactions = {
            ...makeSettlementSelection(firstGroupKey, 1),
            ...makeSettlementSelection(secondGroupKey, 1),
        };
        const searchData = makeSearchData({
            [firstGroupKey]: makeSettlementGroup({entryID: 123, policyID: 'policy1'}),
            [secondGroupKey]: makeSettlementGroup({entryID: 456, policyID: undefined}),
        });

        // Both settlements are the same feed (US), so they group into one exportable feed.
        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.hasMultipleFeeds).toBe(false);
        expect(selection?.feeds.at(0)?.entryIDs).toEqual([123, 456]);
    });

    it('flags multiple feeds when settlements belong to different feeds (different fundID, same program)', () => {
        const firstGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const secondGroupKey = `${CONST.SEARCH.GROUP_PREFIX}456`;
        const selectedTransactions: SelectedTransactions = {
            ...makeSettlementSelection(firstGroupKey, 1),
            ...makeSettlementSelection(secondGroupKey, 1),
        };
        // Same program (US) but different feeds (fundID 1 vs 2), e.g. two workspaces each provisioned their own feed.
        const searchData = makeSearchData({
            [firstGroupKey]: makeSettlementGroup({entryID: 123, feedCountry: 'US', fundID: 1}),
            [secondGroupKey]: makeSettlementGroup({entryID: 456, feedCountry: 'US', fundID: 2}),
        });

        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.hasMultipleFeeds).toBe(true);
        expect(getStatementParamsForExport(expensifyCardStatementQueryJSON, selectedTransactions, searchData)).toBeUndefined();
    });

    it('flags multiple feeds even when one feed is not exportable (admin of one feed, not the other)', () => {
        const firstGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const secondGroupKey = `${CONST.SEARCH.GROUP_PREFIX}456`;
        const selectedTransactions: SelectedTransactions = {
            ...makeSettlementSelection(firstGroupKey, 1),
            ...makeSettlementSelection(secondGroupKey, 1),
        };
        // The user administers feed 1 but not feed 2. Grouping by feed before checking exportability keeps feed 2 in
        // the count, so the multi-feed message fires instead of silently exporting only feed 1.
        const searchData = makeSearchData({
            [firstGroupKey]: makeSettlementGroup({entryID: 123, fundID: 1, canExportStatement: true}),
            [secondGroupKey]: makeSettlementGroup({entryID: 456, fundID: 2, canExportStatement: false}),
        });

        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.hasMultipleFeeds).toBe(true);
        expect(getStatementParamsForExport(expensifyCardStatementQueryJSON, selectedTransactions, searchData)).toBeUndefined();
    });

    it('flags multiple feeds when settlements have no single feed (missing fundID)', () => {
        const firstGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const secondGroupKey = `${CONST.SEARCH.GROUP_PREFIX}456`;
        const selectedTransactions: SelectedTransactions = {
            ...makeSettlementSelection(firstGroupKey, 1),
            ...makeSettlementSelection(secondGroupKey, 1),
        };
        // A settlement with no fundID already spans more than one feed, so two of them must not collapse into one
        // exportable feed - each stays distinct so the multi-feed guard triggers instead of exporting a mixed statement.
        const searchData = makeSearchData({
            [firstGroupKey]: makeSettlementGroup({entryID: 123, fundID: undefined}),
            [secondGroupKey]: makeSettlementGroup({entryID: 456, fundID: undefined}),
        });

        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.hasMultipleFeeds).toBe(true);
        expect(getStatementParamsForExport(expensifyCardStatementQueryJSON, selectedTransactions, searchData)).toBeUndefined();
    });

    it('folds a selected cash back credit into the settlement feed it was paid through', () => {
        // Given a settlement and a cash back credit paid through the same feed (domainAccountID equals the settlement fundID)
        const cashBackKey = `${CONST.SEARCH.GROUP_PREFIX}789`;
        const settlementKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions: SelectedTransactions = {
            [cashBackKey]: makeSelectedTransaction(),
            [settlementKey]: makeSelectedTransaction(),
        };
        // The cash back row comes first so the feed's feedCountry and canExportStatement must still come from the settlement.
        const searchData = makeSearchData({
            [cashBackKey]: makeSettlementGroup({
                entryID: 789,
                count: 0,
                total: -2500,
                isCashBack: true,
                fundID: undefined,
                domainAccountID: 1,
                feedCountry: undefined,
                canExportStatement: undefined,
            }),
            [settlementKey]: makeSettlementGroup({entryID: 123, fundID: 1}),
        });

        // When the statement selection is built
        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);

        // Then they form one feed with both entries, and the feed details come from the settlement
        expect(selection?.hasMultipleFeeds).toBe(false);
        expect(selection?.feeds).toEqual([{policyID: undefined, feedCountry: 'US', fundID: 1, entryIDs: [123, 789], canExportStatement: true}]);
    });

    it('exports a cash back only selection as a single feed', () => {
        // Given only a cash back credit is selected
        const cashBackKey = `${CONST.SEARCH.GROUP_PREFIX}789`;
        const selectedTransactions: SelectedTransactions = {[cashBackKey]: makeSelectedTransaction()};
        const searchData = makeSearchData({
            [cashBackKey]: makeSettlementGroup({entryID: 789, count: 0, total: -2500, isCashBack: true, fundID: undefined, domainAccountID: 1}),
        });

        // When the statement selection is built
        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);

        // Then it is exported on its own as the feed it was paid through
        expect(selection?.hasMultipleFeeds).toBe(false);
        expect(selection?.feeds).toEqual([{policyID: undefined, feedCountry: 'US', fundID: 1, entryIDs: [789], canExportStatement: true}]);
    });

    it('builds settlement export params from a cash back only selection', () => {
        // Given only a cash back credit is selected
        const cashBackKey = `${CONST.SEARCH.GROUP_PREFIX}789`;
        const selectedTransactions: SelectedTransactions = {[cashBackKey]: makeSelectedTransaction()};
        const searchData = makeSearchData({
            [cashBackKey]: makeSettlementGroup({entryID: 789, count: 0, total: -2500, isCashBack: true, fundID: undefined, domainAccountID: 1}),
        });

        // When the CSV settlement export builds its params
        const params = getStatementParamsForExport(expensifyCardStatementQueryJSON, selectedTransactions, searchData);

        // Then they carry the credit's entry ID and feed scope, so a cash back only feed exports even though it has no expense children.
        expect(params).toEqual({policyID: undefined, feedCountry: 'US', entryIDs: [789]});
    });

    describe('getExpensifyCardSettlementsCSVParams', () => {
        function buildSelection(queryJSON: SearchQueryJSON, selectedTransactions: SelectedTransactions, searchData: SearchResultDataType) {
            return getExpensifyCardStatementSelection(queryJSON, selectedTransactions, {}, searchData);
        }

        it('forwards the strict settlement mode, entry IDs and feed scope for a single eligible feed', () => {
            // Given a selection covering a single eligible feed
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
            const selection = buildSelection(scopedQueryJSON, makeSettlementSelection(groupKey, 1), makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123})}));

            // When the settlement CSV export params are built
            const parameters = getExpensifyCardSettlementsCSVParams(selection, false, 'jsonQuery', 'Expensify Card Settlements');

            // Then the request carries no generated columns and no column labels, so it is independent of the visible columns.
            expect(parameters).toEqual({
                jsonQuery: 'jsonQuery',
                reportIDList: [],
                transactionIDList: [],
                isBasicExport: false,
                exportColumnLabels: '{}',
                exportName: 'Expensify Card Settlements',
                exportMode: CONST.EXPORT_MODE.EXPENSIFY_CARD_SETTLEMENTS,
                entryIDs: [123],
                feedCountry: 'US',
                policyID: 'policy1',
            });
        });

        it('exports a cash back only feed', () => {
            // Given only a cash back credit is selected
            const cashBackKey = `${CONST.SEARCH.GROUP_PREFIX}789`;
            const selection = buildSelection(
                expensifyCardStatementQueryJSON,
                {[cashBackKey]: makeSelectedTransaction()},
                makeSearchData({[cashBackKey]: makeSettlementGroup({entryID: 789, count: 0, total: -2500, isCashBack: true, fundID: undefined, domainAccountID: 1})}),
            );

            // When the settlement CSV export params are built
            const parameters = getExpensifyCardSettlementsCSVParams(selection, false, 'jsonQuery', 'Expensify Card Settlements');

            // Then the export runs in strict settlement mode and forwards the credit's entry ID
            expect(parameters).toEqual(expect.objectContaining({exportMode: CONST.EXPORT_MODE.EXPENSIFY_CARD_SETTLEMENTS, entryIDs: [789]}));
        });

        it('returns undefined for an all-matching selection', () => {
            // Given a select-all-matching selection for a single feed
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
            const selection = buildSelection(expensifyCardStatementQueryJSON, makeSettlementSelection(groupKey, 1), makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123})}));

            // When the settlement CSV export params are built with the all-matching flag set
            const parameters = getExpensifyCardSettlementsCSVParams(selection, true, 'jsonQuery', 'Expensify Card Settlements');

            // Then no params are produced, because a whole-settlement export cannot run on a partial loaded page
            expect(parameters).toBeUndefined();
        });

        it('returns undefined when the selection spans multiple feeds', () => {
            // Given a selection spanning two different feeds
            const firstGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
            const secondGroupKey = `${CONST.SEARCH.GROUP_PREFIX}456`;
            const selection = buildSelection(
                expensifyCardStatementQueryJSON,
                {...makeSettlementSelection(firstGroupKey, 1), ...makeSettlementSelection(secondGroupKey, 1)},
                makeSearchData({[firstGroupKey]: makeSettlementGroup({entryID: 123, fundID: 1}), [secondGroupKey]: makeSettlementGroup({entryID: 456, fundID: 2})}),
            );

            // When the settlement CSV export params are built
            const parameters = getExpensifyCardSettlementsCSVParams(selection, false, 'jsonQuery', 'Expensify Card Settlements');

            // Then no params are produced, because a settlement export is scoped to one feed
            expect(parameters).toBeUndefined();
        });

        it('returns undefined when there is no selection', () => {
            // Given no selection
            // When the settlement CSV export params are built
            const parameters = getExpensifyCardSettlementsCSVParams(undefined, false, 'jsonQuery', 'Expensify Card Settlements');

            // Then no params are produced
            expect(parameters).toBeUndefined();
        });
    });

    it('flags multiple feeds when a cash back credit was paid through a different feed than the selected settlement', () => {
        // Given a settlement and a cash back credit paid through a different feed
        const cashBackKey = `${CONST.SEARCH.GROUP_PREFIX}789`;
        const settlementKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions: SelectedTransactions = {
            [cashBackKey]: makeSelectedTransaction(),
            [settlementKey]: makeSelectedTransaction(),
        };
        const searchData = makeSearchData({
            [cashBackKey]: makeSettlementGroup({entryID: 789, count: 0, total: -2500, isCashBack: true, fundID: undefined, domainAccountID: 2}),
            [settlementKey]: makeSettlementGroup({entryID: 123, fundID: 1}),
        });

        // When the statement selection is built
        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);

        // Then the selection spans two feeds, so the export is blocked with the multi-feed message
        expect(selection?.hasMultipleFeeds).toBe(true);
        expect(getStatementParamsForExport(expensifyCardStatementQueryJSON, selectedTransactions, searchData)).toBeUndefined();
    });

    it('keeps a cash back credit with no domainAccountID as its own feed', () => {
        // Given a settlement and a cash back credit that does not say which feed paid it
        const cashBackKey = `${CONST.SEARCH.GROUP_PREFIX}789`;
        const settlementKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions: SelectedTransactions = {
            [cashBackKey]: makeSelectedTransaction(),
            [settlementKey]: makeSelectedTransaction(),
        };
        const searchData = makeSearchData({
            [cashBackKey]: makeSettlementGroup({entryID: 789, count: 0, total: -2500, isCashBack: true, fundID: undefined}),
            [settlementKey]: makeSettlementGroup({entryID: 123, fundID: 1}),
        });

        // When the statement selection is built
        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);

        // Then the credit is not assumed to belong to the settlement's feed and counts as a separate one
        expect(selection?.hasMultipleFeeds).toBe(true);
    });

    it('still flags multiple feeds when a cash back credit is selected with settlements from two feeds', () => {
        // Given settlements from two feeds plus a cash back credit from one of them
        const cashBackKey = `${CONST.SEARCH.GROUP_PREFIX}789`;
        const firstGroupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const secondGroupKey = `${CONST.SEARCH.GROUP_PREFIX}456`;
        const selectedTransactions: SelectedTransactions = {
            [cashBackKey]: makeSelectedTransaction(),
            ...makeSettlementSelection(firstGroupKey, 1),
            ...makeSettlementSelection(secondGroupKey, 1),
        };
        const searchData = makeSearchData({
            [cashBackKey]: makeSettlementGroup({entryID: 789, count: 0, total: -2500, isCashBack: true, fundID: undefined, domainAccountID: 1}),
            [firstGroupKey]: makeSettlementGroup({entryID: 123, fundID: 1}),
            [secondGroupKey]: makeSettlementGroup({entryID: 456, fundID: 2}),
        });

        // When the statement selection is built
        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);

        // Then folding the credit in does not hide that the settlements already span two feeds
        expect(selection?.hasMultipleFeeds).toBe(true);
        expect(getStatementParamsForExport(expensifyCardStatementQueryJSON, selectedTransactions, searchData)).toBeUndefined();
    });

    it('hides the export when a transaction-narrowing filter is active', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 2);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 2})});
        const narrowedQueryJSON: SearchQueryJSON = {
            ...expensifyCardStatementQueryJSON,
            flatFilters: [
                ...expensifyCardStatementQueryJSON.flatFilters,
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'Starbucks'}]},
            ],
        };

        expect(getExpensifyCardStatementSelection(narrowedQueryJSON, selectedTransactions, {}, searchData)).toBeUndefined();
    });

    it('hides the export when a non-all expense status narrows the rows', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 2);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 2})});
        // status:unreported narrows which expenses are shown, so the PDF would not match the on-screen rows.
        const narrowedStatusQueryJSON: SearchQueryJSON = {
            ...expensifyCardStatementQueryJSON,
            flatFilters: [
                ...expensifyCardStatementQueryJSON.flatFilters,
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS, filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.STATUS.EXPENSE.UNREPORTED}]},
            ],
        };

        expect(getExpensifyCardStatementSelection(narrowedStatusQueryJSON, selectedTransactions, {}, searchData)).toBeUndefined();
    });

    it('keeps the export when only statement-scope filters are active', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 2);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 2})});
        const scopeFilteredQueryJSON: SearchQueryJSON = {
            ...scopedQueryJSON,
            flatFilters: [
                ...scopedQueryJSON.flatFilters,
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN, filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, value: '2026-05-01'}]},
            ],
        };

        const selection = getExpensifyCardStatementSelection(scopeFilteredQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.feeds).toEqual([{policyID: 'policy1', feedCountry: 'US', fundID: 1, entryIDs: [123], canExportStatement: true}]);
    });

    it('keeps the export when a bank account filter is active', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 2);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 2})});
        // A settlement debits exactly one bank account, so bankAccount keeps or drops whole settlements, never rows
        // inside one - the PDF still matches the on-screen rows. That holds for every operator and account count, so a
        // multi-account or negated filter is exportable too, unlike policyID which the statement has to scope.
        const bankAccountFilterVariants: QueryFilter[][] = [
            [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: '123456789'}],
            [
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: '123456789'},
                {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: '987654321'},
            ],
            [{operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: '123456789'}],
        ];

        for (const filters of bankAccountFilterVariants) {
            const bankAccountFilteredQueryJSON: SearchQueryJSON = {
                ...expensifyCardStatementQueryJSON,
                flatFilters: [...expensifyCardStatementQueryJSON.flatFilters, {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT, filters}],
            };

            const selection = getExpensifyCardStatementSelection(bankAccountFilteredQueryJSON, selectedTransactions, {}, searchData);
            expect(selection?.feeds).toEqual([{policyID: undefined, feedCountry: 'US', fundID: 1, entryIDs: [123], canExportStatement: true}]);
        }
    });

    it('keeps the export scoped to the workspace when a bank account filter is also active', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 2);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 2})});
        // Isolating one card program by its settlement account and then narrowing to a workspace is the reason the
        // filter is allowed, so the statement still has to come back scoped to that workspace.
        const scopedBankAccountQueryJSON: SearchQueryJSON = {
            ...scopedQueryJSON,
            flatFilters: [
                ...scopedQueryJSON.flatFilters,
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT, filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: '123456789'}]},
            ],
        };

        expect(getStatementParamsForExport(scopedBankAccountQueryJSON, selectedTransactions, searchData)).toEqual({policyID: 'policy1', feedCountry: 'US', entryIDs: [123]});
    });

    it('hides the export when a bank account filter is mixed with a transaction-narrowing filter', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 2);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, count: 2})});
        // Allowing bankAccount must not make the rest of the query exportable: category still narrows the rows inside
        // the settlement, so the PDF would disagree with them.
        const mixedQueryJSON: SearchQueryJSON = {
            ...expensifyCardStatementQueryJSON,
            flatFilters: [
                ...expensifyCardStatementQueryJSON.flatFilters,
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT, filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: '123456789'}]},
                {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: 'Travel'}]},
            ],
        };

        expect(getExpensifyCardStatementSelection(mixedQueryJSON, selectedTransactions, {}, searchData)).toBeUndefined();
    });

    it('includes failed settlements in the selection (the statement labels their status)', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 1);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, state: 5})});

        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.feeds).toEqual([{policyID: undefined, feedCountry: 'US', fundID: 1, entryIDs: [123], canExportStatement: true}]);
    });

    it('includes pending settlements in the selection', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 1);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, state: 0})});

        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.feeds).toEqual([{policyID: undefined, feedCountry: 'US', fundID: 1, entryIDs: [123], canExportStatement: true}]);
    });

    it('includes settlements that are settled pending batch processing (state 9)', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 1);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, state: 9})});

        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.hasMultipleFeeds).toBe(false);
        expect(selection?.feeds).toEqual([{policyID: undefined, feedCountry: 'US', fundID: 1, entryIDs: [123], canExportStatement: true}]);
    });

    it('hides the export when the backend marks the settlement as not exportable', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 1);
        // The statement is admin-only. The backend stamps canExportStatement=false for a user who is not an admin of
        // the feed (e.g. a cardholder who can still see the settlement in search), so the action must stay hidden.
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, canExportStatement: false})});

        expect(getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData)).toBeUndefined();
    });

    it('includes the settlement when the backend marks it as exportable', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}123`;
        const selectedTransactions = makeSettlementSelection(groupKey, 1);
        const searchData = makeSearchData({[groupKey]: makeSettlementGroup({entryID: 123, canExportStatement: true})});

        const selection = getExpensifyCardStatementSelection(expensifyCardStatementQueryJSON, selectedTransactions, {}, searchData);
        expect(selection?.feeds).toEqual([{policyID: undefined, feedCountry: 'US', fundID: 1, entryIDs: [123], canExportStatement: true}]);
    });
});
