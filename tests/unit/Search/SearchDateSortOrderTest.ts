import type {TransactionListItemType, TransactionReportGroupListItemType} from '@components/Search/SearchList/ListItem/types';
import type {SortOrder} from '@components/Search/types';

import {getSortedSections} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';

import createMock from '../../utils/createMock';
import {localeCompare, translateLocal} from '../../utils/TestHelper';

// Values shaped like the Search snapshot: `date` is the transaction's created (or modifiedCreated) date, with or without a time;
// `inserted` has milliseconds; transaction IDs are 64-bit integers of different lengths.
const DATES = ['2026-12-10', '2026-12-10 00:00:00', '2026-12-10 09:15:00', '2026-12-09 23:59:59', '2026-12-09', '2026-01-05', '2025-12-31 12:00:00', ''];
const INSERTED = ['2026-12-10 09:15:00.123', '2026-12-10 09:15:00.124', '2026-12-10 09:15:00', '2026-12-09 23:59:59.999', ''];
const IDS = ['9', '10', '99', '100', '1234567890123456789', '987654321098765432', '5480412845436218021', '0', 'optimistic-abc', '00012'];
const INTEGER_IDS = ['9', '10', '99', '100', '0', '1234567890123456789', '987654321098765432', '5480412845436218021', '19', '2'];

/** Builds expenses that share a date and inserted time, so only their IDs order them. */
function buildTransactionsWithIDs(ids: string[]): TransactionListItemType[] {
    return ids.map((transactionID) => createMock<TransactionListItemType>({transactionID, keyForList: transactionID, date: '2026-12-10', inserted: '2026-12-10 09:15:00.123'}));
}

/** Builds `count` transactions whose dates, inserted times and IDs repeat, so every tiebreaker gets exercised. */
function buildTransactions(count: number, reportIndex: number): TransactionListItemType[] {
    return Array.from({length: count}, (unused, index) => {
        const transactionID = `${IDS.at((index * 7 + reportIndex) % IDS.length)}${index >= IDS.length ? index : ''}`;
        return createMock<TransactionListItemType>({
            transactionID,
            keyForList: `${reportIndex}-${index}`,
            date: DATES.at((index * 3 + reportIndex) % DATES.length),
            inserted: INSERTED.at((index * 2 + reportIndex) % INSERTED.length),
        });
    });
}

/** The order Search had before the fast path: every string comparison goes through the collator, as in compareValues. */
function compareWithCollator(a: string | undefined, b: string | undefined, isAsc: boolean): number {
    const aIsEmpty = a === undefined || a === '';
    const bIsEmpty = b === undefined || b === '';
    if (aIsEmpty && bIsEmpty) {
        return 0;
    }
    if (aIsEmpty) {
        return isAsc ? -1 : 1;
    }
    if (bIsEmpty) {
        return isAsc ? 1 : -1;
    }
    return isAsc ? localeCompare(a, b) : localeCompare(b, a);
}

function sortByDateWithCollator(transactions: TransactionListItemType[], sortOrder: SortOrder): string[] {
    const isAsc = sortOrder === CONST.SEARCH.SORT_ORDER.ASC;
    return [...transactions]
        .sort((a, b) => {
            const primary = compareWithCollator(a.date, b.date, isAsc);
            if (primary !== 0 || ((a.date ?? '') === '' && (b.date ?? '') === '')) {
                return primary;
            }
            return compareWithCollator(a.inserted, b.inserted, isAsc) || compareWithCollator(a.transactionID, b.transactionID, isAsc);
        })
        .map((transaction) => transaction.keyForList ?? '');
}

describe('Search date sort order', () => {
    it.each([CONST.SEARCH.SORT_ORDER.ASC, CONST.SEARCH.SORT_ORDER.DESC])('keeps the collator order when sorting expenses by date %s', (sortOrder) => {
        // Given expenses with equal dates, dates with and without a time, equal inserted times, empty values and IDs of different lengths
        const transactions = buildTransactions(120, 0);

        // When they are sorted by date
        const sorted = getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE, [...transactions], localeCompare, translateLocal, CONST.SEARCH.TABLE_COLUMNS.DATE, sortOrder);

        // Then the order is the one the collator gives, because plain comparison is only a shortcut for values it orders the same way
        expect(sorted.map((item) => ('keyForList' in item ? item.keyForList : undefined))).toEqual(sortByDateWithCollator(transactions, sortOrder));
    });

    it.each([CONST.SEARCH.SORT_ORDER.ASC, CONST.SEARCH.SORT_ORDER.DESC])('keeps the collator order of integer transaction IDs %s', (sortOrder) => {
        // Given expenses that share a date and inserted time, so only their IDs, all plain integers of different lengths, order them
        const transactions = buildTransactionsWithIDs(INTEGER_IDS);

        // When they are sorted by date
        const sorted = getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE, [...transactions], localeCompare, translateLocal, CONST.SEARCH.TABLE_COLUMNS.DATE, sortOrder);

        // Then the IDs keep the collator's numeric order, which the integer comparison gives without the collator
        expect(sorted.map((item) => ('keyForList' in item ? item.keyForList : undefined))).toEqual(sortByDateWithCollator(transactions, sortOrder));
    });

    it.each([
        {name: 'skips the collator when every date and ID has a fixed format', extraIDs: [], shouldUseCollator: false},
        {name: 'falls back to the collator when an ID has 20 digits', extraIDs: ['12345678901234567890'], shouldUseCollator: true},
    ])('$name', ({extraIDs, shouldUseCollator}) => {
        // Given expenses ordered only by integer IDs of up to 19 digits, plus a 20-digit ID in the fallback case, because Hermes on iOS orders 20-digit runs differently
        const transactions = buildTransactionsWithIDs([...INTEGER_IDS, ...extraIDs]);
        const collatorCompare = jest.fn(localeCompare);

        // When they are sorted by date with a collator that counts its calls
        const sorted = getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE, [...transactions], collatorCompare, translateLocal, CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.SORT_ORDER.DESC);

        // Then the collator runs only when a value falls outside the fixed formats, which is what keeps the sort fast, and the order stays the collator's
        expect(collatorCompare.mock.calls.length > 0).toBe(shouldUseCollator);
        expect(sorted.map((item) => ('keyForList' in item ? item.keyForList : undefined))).toEqual(sortByDateWithCollator(transactions, CONST.SEARCH.SORT_ORDER.DESC));
    });

    it('sorts the expenses array it is given in place', () => {
        // Given expenses in an unsorted order
        const transactions = buildTransactions(60, 1);
        const expectedOrder = sortByDateWithCollator(transactions, CONST.SEARCH.SORT_ORDER.DESC);

        // When they are sorted by date
        const sorted = getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE, transactions, localeCompare, translateLocal, CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.SORT_ORDER.DESC);

        // Then the array passed in holds the sorted order, because Search builds the receipt carousel from that array
        expect(sorted).toBe(transactions);
        expect(transactions.map((transaction) => transaction.keyForList)).toEqual(expectedOrder);
    });

    it('keeps the collator order of the expenses inside each report row', () => {
        // Given report rows whose expenses repeat dates, inserted times and IDs
        const reports = Array.from({length: 4}, (unused, reportIndex) =>
            createMock<TransactionReportGroupListItemType>({
                groupedBy: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                reportID: String(reportIndex + 1),
                keyForList: String(reportIndex + 1),
                created: DATES.at(reportIndex),
                transactions: buildTransactions(40 + reportIndex * 13, reportIndex),
            }),
        );
        const expected = new Map(reports.map((report) => [report.reportID, sortByDateWithCollator(report.transactions, CONST.SEARCH.SORT_ORDER.DESC)]));

        // When the Reports view sorts them with no sort column, which sorts each report's expenses by date, newest first
        const sorted = getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, reports, localeCompare, translateLocal);

        // Then every report keeps the collator's expense order, and the reports keep the collator's created order
        for (const report of sorted) {
            if (!('transactions' in report) || !('reportID' in report) || !report.reportID) {
                throw new Error('Expected report rows');
            }
            expect(report.transactions.map((transaction) => transaction.keyForList)).toEqual(expected.get(report.reportID));
        }
        const expectedReportOrder = [...reports]
            .sort((a, b) => (!a.created || !b.created ? 0 : localeCompare(b.created.toLowerCase(), a.created.toLowerCase())))
            .map((report) => report.reportID);
        expect(sorted.map((report) => ('reportID' in report ? report.reportID : undefined))).toEqual(expectedReportOrder);
    });
});
