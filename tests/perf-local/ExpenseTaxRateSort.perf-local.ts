/** Measures sorting loaded expenses by the displayed tax name on one page and across multiple pages. */
import {getSortedTransactionData} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';

import {measureFunction} from 'reassure';

import {buildTransactionRow} from '../utils/collections/searchListItems';
import createBulkWorkspaceFixture from '../utils/createBulkWorkspaceFixture';

const TAX_RATE_COUNT = 100;
const compare = new Intl.Collator('en').compare;

test.each([CONST.SEARCH.RESULTS_PAGE_SIZE, 1000])('sort %i expenses by tax rate', async (count) => {
    // Given mixed tax codes whose names sort differently from the initial merchant order
    const {ids, policy} = createBulkWorkspaceFixture(TAX_RATE_COUNT);
    // A stride of 37 is coprime with 100, so each block visits every tax code once in mixed order.
    const rows = Array.from({length: count}, (_, index) => buildTransactionRow(index, String(index), {policy, taxCode: ids[(index * 37) % TAX_RATE_COUNT]}));
    const expected = rows.toSorted((a, b) => compare(a.taxCode ?? '', b.taxCode ?? ''));

    // When the user sorts the same unsorted expenses on each run
    const sortExpenses = () => getSortedTransactionData([...rows], compare, () => 'Default', CONST.SEARCH.TABLE_COLUMNS.TAX_RATE, CONST.SEARCH.SORT_ORDER.ASC);
    const result = await measureFunction(sortExpenses, {runs: 8, warmupRuns: 1, writeFile: false});

    // Then expenses with tied tax names retain their relative order
    expect(sortExpenses().map((row) => row.transactionID)).toEqual(expected.map((row) => row.transactionID));
    process.stdout.write(`${JSON.stringify({count, mean: result.meanDuration, durations: result.durations})}\n`);
});
