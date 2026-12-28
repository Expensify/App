import type {TransactionWithOptionalSearchFields} from '@components/TransactionItemRow/types';

import DateUtils from '@libs/DateUtils';
import getTransactionRowAccessibilityLabel from '@libs/getTransactionRowAccessibilityLabel';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';

import {convertToDisplayString, translateLocal} from '../utils/TestHelper';

const deps = {dateFnsLocale: undefined, translate: translateLocal, convertToDisplayString};
const CREATED = '2024-12-11';

function buildTransaction(overrides: Partial<TransactionWithOptionalSearchFields> = {}): TransactionWithOptionalSearchFields {
    return {
        transactionID: '1',
        reportID: '1',
        amount: 1234,
        currency: 'PLN',
        created: CREATED,
        merchant: 'Audit Cafe',
        category: 'Advertising',
        comment: {comment: ''},
        ...overrides,
    };
}

describe('getTransactionRowAccessibilityLabel', () => {
    const date = DateUtils.formatToMonthDayWithOptionalYearInUTC(CREATED, undefined);

    beforeAll(() => {
        IntlStore.load(CONST.LOCALES.EN);
    });

    it('reads the merchant, amount, date, category and type in the order the row shows them', () => {
        // Given a cash expense with a merchant and a category
        const transaction = buildTransaction();

        // When its row label is built
        const label = getTransactionRowAccessibilityLabel(transaction, undefined, undefined, undefined, deps);

        // Then the label carries every value the row shows, formatted like its cells, so two rows can be told apart
        expect(label).toBe(`Audit Cafe, ${convertToDisplayString(1234, 'PLN')}, ${date}, Advertising, ${translateLocal('iou.cash')}`);
    });

    it('starts with the description as plain text when the expense has no merchant', () => {
        // Given an expense without a merchant, whose description is stored as HTML
        const transaction = buildTransaction({merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT, comment: {comment: 'Lunch &amp; drinks'}});

        // When its row label is built
        const label = getTransactionRowAccessibilityLabel(transaction, undefined, undefined, undefined, deps);

        // Then the row is named after the description and the values after it, so it no longer reads only "View details"
        expect(label).toMatch(/^Lunch & drinks, .*12\.34, /);
    });

    it('starts with the amount when the expense has neither a merchant nor a description', () => {
        // Given an expense with no merchant and no description
        const transaction = buildTransaction({merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT});

        // When its row label is built
        const label = getTransactionRowAccessibilityLabel(transaction, undefined, undefined, undefined, deps);

        // Then the label still names the row by what it shows, without a stray separator
        expect(label).toBe(`${convertToDisplayString(1234, 'PLN')}, ${date}, Advertising, ${translateLocal('iou.cash')}`);
    });

    it('leaves out the amount and type while the receipt scans', () => {
        // Given an expense whose receipt is still being scanned, so it has no merchant or amount yet
        const transaction = buildTransaction({
            merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
            amount: 0,
            category: '',
            receipt: {state: CONST.IOU.RECEIPT_STATE.SCANNING, source: 'receipt.jpg'},
        });

        // When its row label is built
        const label = getTransactionRowAccessibilityLabel(transaction, undefined, undefined, undefined, deps);

        // Then "Scanning..." is read once, as the row hides the amount and type that would repeat it
        expect(label).toBe(`${translateLocal('iou.receiptStatusTitle')}, ${date}`);
    });

    it('leaves out a missing category', () => {
        // Given an expense with the placeholder category the row does not show
        const transaction = buildTransaction({category: CONST.SEARCH.CATEGORY_EMPTY_VALUE});

        // When its row label is built
        const label = getTransactionRowAccessibilityLabel(transaction, undefined, undefined, undefined, deps);

        // Then no category is read
        expect(label).not.toContain(CONST.SEARCH.CATEGORY_EMPTY_VALUE);
        expect(label).toBe(`Audit Cafe, ${convertToDisplayString(1234, 'PLN')}, ${date}, ${translateLocal('iou.cash')}`);
    });

    it('ends with the red text the row shows, read as plain text, since the row name replaces what is inside it', () => {
        // Given a cash expense whose row shows red error text, which can carry HTML like a link
        const transaction = buildTransaction({category: ''});

        // When its row label is built with that text
        const label = getTransactionRowAccessibilityLabel(transaction, undefined, undefined, undefined, {...deps, errorHTML: 'Receipt required. <a href="https://example.com">Add it</a>.'});

        // Then the text is read last and without the markup, so a screen reader user hears why the row needs attention
        expect(label).toBe(`Audit Cafe, ${convertToDisplayString(1234, 'PLN')}, ${date}, ${translateLocal('iou.cash')}, Receipt required. Add it.`);
    });
});
