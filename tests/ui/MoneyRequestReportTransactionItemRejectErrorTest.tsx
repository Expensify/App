import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MoneyRequestReportTransactionItem from '@components/MoneyRequestReportView/MoneyRequestReportTransactionItem';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';

import type * as CopyableTextRowPress from '@hooks/useCopyableTextRowPress';

import canUseTouchScreen from '@libs/DeviceCapabilities/canUseTouchScreen';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type Transaction from '@src/types/onyx/Transaction';

import {PortalProvider} from '@gorhom/portal';
import escapeRegExp from 'lodash/escapeRegExp';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import getOnyxValue from '../utils/getOnyxValue';
import {convertToDisplayString, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native');
jest.mock('@libs/DeviceCapabilities/canUseTouchScreen', () => jest.fn());

const mockIsPressStartOnCopyableText = jest.fn<boolean, [unknown]>();
jest.mock('@hooks/useCopyableTextRowPress', () => {
    const actual = jest.requireActual<typeof CopyableTextRowPress>('@hooks/useCopyableTextRowPress');
    return {...actual, __esModule: true, default: actual.default, isPressStartOnCopyableText: (event: unknown) => mockIsPressStartOnCopyableText(event)};
});

const mockedCanUseTouchScreen = jest.mocked(canUseTouchScreen);

const REPORT_ID = '12345';
const TRANSACTION_ID = '67890';
const ERROR_TIMESTAMP = '1770000000000000';
const RECEIPT_ERROR_TIMESTAMP = '1770000000000001';
const LATER_ERROR_TIMESTAMP = '1770000000000002';

// The exact copy Web-Expensify returns for this case (Web-Expensify/lib/ReportAPI.php). It is English-only,
// so it must never reach the screen.
const SERVER_REJECT_MESSAGE = 'The expense has already been moved or rejected.';

const report: Report = {
    reportID: REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    currency: CONST.CURRENCY.USD,
    reportName: 'Test report',
};

function buildTransaction(overrides: Partial<Transaction> = {}): Transaction {
    return {
        ...createRandomTransaction(0),
        transactionID: TRANSACTION_ID,
        reportID: REPORT_ID,
        amount: 1000,
        currency: CONST.CURRENCY.USD,
        merchant: 'Test Merchant',
        ...overrides,
    };
}

/** A transaction the server reported as already moved, which lands under its own `reject` error field. */
function buildTransactionWithRejectError(): Transaction {
    return buildTransaction({errorFields: {reject: {[ERROR_TIMESTAMP]: SERVER_REJECT_MESSAGE}}});
}

function buildTransactionWithReceiptAndServerError(serverRejection: string, receiptMessage?: string, laterError?: string): Transaction {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Onyx.merge combines server string errors and client ReceiptError entries on the same errors map at runtime.
    const mixedErrors = {
        [ERROR_TIMESTAMP]: serverRejection,
        [RECEIPT_ERROR_TIMESTAMP]: {
            error: CONST.IOU.RECEIPT_ERROR,
            source: 'https://expensify.com/receipt.jpg',
            filename: 'receipt.jpg',
            action: CONST.IOU.ACTION_PARAMS.MONEY_REQUEST,
            retryParams: '{}',
            ...(receiptMessage !== undefined ? {message: receiptMessage} : {}),
        },
        ...(laterError !== undefined ? {[LATER_ERROR_TIMESTAMP]: laterError} : {}),
    } as unknown as Transaction['errors'];

    return buildTransaction({errors: mixedErrors});
}

describe('MoneyRequestReportTransactionItem - reject errors', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdatesWithAct();
    });

    beforeEach(() => {
        mockedCanUseTouchScreen.mockReturnValue(false);
        mockIsPressStartOnCopyableText.mockReturnValue(false);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
        await waitForBatchedUpdatesWithAct();
    });

    async function renderTransactionItem(transaction: Transaction, handleOnPress = jest.fn(), handleLongPress = jest.fn()) {
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
        });
        await waitForBatchedUpdatesWithAct();

        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
                <ScreenWrapper testID="test">
                    <PortalProvider>
                        <MoneyRequestReportTransactionItem
                            transactionID={transaction.transactionID}
                            reportOwnerLogin={undefined}
                            policyID={report.policyID}
                            report={report}
                            policy={undefined}
                            isSelectionModeEnabled={false}
                            toggleTransaction={jest.fn()}
                            handleOnPress={handleOnPress}
                            handleLongPress={handleLongPress}
                            isSelected={false}
                            dateColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                            postedColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                            amountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                            taxAmountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                            columns={[CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]}
                            shouldBeHighlighted={false}
                        />
                    </PortalProvider>
                </ScreenWrapper>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        return {handleLongPress, handleOnPress};
    }

    it('should show the translated copy instead of the English message the server sent', async () => {
        // Given: An expense the server refused to reject because it had already moved
        await renderTransactionItem(buildTransactionWithRejectError());

        // Then: The user sees the app's own copy, not the untranslatable server string
        expect(screen.getByText(translateLocal('iou.rejectReport.couldNotRejectExpense'))).toBeOnTheScreen();
        expect(screen.queryByText(SERVER_REJECT_MESSAGE)).not.toBeOnTheScreen();
    });

    it('should show the reject error once, not again inside the row', async () => {
        // Given: An expense the server refused to reject
        await renderTransactionItem(buildTransactionWithRejectError());

        // Then: Only the dismissible message is shown, so the row itself carries no duplicate of it
        expect(screen.getAllByText(translateLocal('iou.rejectReport.couldNotRejectExpense'))).toHaveLength(1);
        expect(screen.queryByTestId('TransactionItemRowRBR')).not.toBeOnTheScreen();
    });

    it('names the row after its expense, so rows in the report can be told apart', async () => {
        // Given: An ordinary expense whose merchant was not edited
        // When: Its row renders in the report
        await renderTransactionItem(buildTransaction({modifiedMerchant: '', created: '2024-01-15', category: 'Food'}));

        // Then: The row is named after the merchant followed by the other values it shows, and "View details" says what pressing it does
        const amount = convertToDisplayString(-1000, CONST.CURRENCY.USD);
        expect(screen.getByLabelText(new RegExp(`^${escapeRegExp(`Test Merchant, ${amount}, Jan 15, 2024, Food, `)}`))).toBe(screen.getByHintText('View details'));
    });

    it('names a row without a merchant or description after the values it shows, not only "View details"', async () => {
        // Given: An expense with no merchant and no description
        // When: Its row renders in the report
        await renderTransactionItem(
            buildTransaction({merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT, modifiedMerchant: '', comment: {comment: ''}, created: '2024-01-15', category: 'Food'}),
        );

        // Then: The row is named after its amount, date and category, so it can still be told apart, and "View details" stays the hint
        const amount = convertToDisplayString(-1000, CONST.CURRENCY.USD);
        expect(screen.getByLabelText(new RegExp(`^${escapeRegExp(`${amount}, Jan 15, 2024, Food, `)}`))).toBe(screen.getByHintText('View details'));
    });

    it('should show an edit error once, not again inside the row', async () => {
        // Given: An expense whose move to another report failed, so it carries a plain message error
        await renderTransactionItem(buildTransaction({errors: {[ERROR_TIMESTAMP]: translateLocal('iou.error.genericEditFailureMessage')}}));

        // Then: Only the dismissible message is shown, so the row's own red line does not repeat it
        expect(screen.getAllByText(translateLocal('iou.error.genericEditFailureMessage'))).toHaveLength(1);
        expect(screen.queryByTestId('TransactionItemRowRBR')).not.toBeOnTheScreen();
    });

    it('should show a scanned expense server rejection error once when ReceiptError carries the same message', async () => {
        const serverRejection = 'New expenses cannot be added to this report.';

        // Given: A scanned expense rejected by the server, carrying both the server string error and a ReceiptError with that message
        const transaction = buildTransactionWithReceiptAndServerError(serverRejection, serverRejection);

        // When: The report transaction row renders the failed expense
        await renderTransactionItem(transaction);

        // Then: Only the dismissible error row shows the message, and TransactionItemRowRBR does not duplicate it
        expect(screen.getAllByText(serverRejection)).toHaveLength(1);
        expect(screen.queryByTestId('TransactionItemRowRBR')).not.toBeOnTheScreen();
    });

    it('should not show an older ReceiptError message in the row when a newer message error supersedes it', async () => {
        const serverRejection = 'New expenses cannot be added to this report.';
        const laterError = 'Unable to find that request';

        // Given: A failed scanned expense followed by a failed edit that added a newer string error
        const transaction = buildTransactionWithReceiptAndServerError(serverRejection, serverRejection, laterError);

        // When: The report transaction row renders the transaction errors
        await renderTransactionItem(transaction);

        // Then: Only the latest message error shows in ErrorMessageRow, and ReceiptError does not re-surface the older rejection in TransactionItemRowRBR
        expect(screen.getByText(laterError)).toBeOnTheScreen();
        expect(screen.queryByText(serverRejection)).not.toBeOnTheScreen();
        expect(screen.queryByTestId('TransactionItemRowRBR')).not.toBeOnTheScreen();
    });

    it('should still show the receipt failure message in the row when ReceiptError has no message', async () => {
        const serverRejection = 'New expenses cannot be added to this report.';

        // Given: A transaction with a string error and an ordinary ReceiptError without a server message
        const transaction = buildTransactionWithReceiptAndServerError(serverRejection);

        // When: The report transaction row renders both the message error and the receipt error
        await renderTransactionItem(transaction);

        // Then: Both the message error row and the row's receipt failure indicator are shown
        expect(screen.getAllByText(serverRejection)).toHaveLength(1);
        expect(screen.getByTestId('TransactionItemRowRBR')).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('iou.error.receiptFailureMessageShort'))).toBeOnTheScreen();
    });

    it('should not let the expense be opened while it carries a reject error', async () => {
        // Given: An expense showing a reject error, so the server no longer has it on this report
        await renderTransactionItem(buildTransactionWithRejectError());

        // Then: The row cannot be opened, because the RHP would immediately dismiss itself
        expect(screen.getByHintText('View details')).toBeDisabled();
    });

    it('should still open an expense that has no reject error', async () => {
        // Given: An ordinary expense
        const {handleOnPress} = await renderTransactionItem(buildTransaction());

        // When: The user presses the row
        expect(screen.getByHintText('View details')).toBeEnabled();
        fireEvent.press(screen.getByHintText('View details'));
        await waitForBatchedUpdatesWithAct();

        // Then: The expense opens as usual
        expect(handleOnPress).toHaveBeenCalledWith(TRANSACTION_ID);
    });

    it('should open row actions when a long press starts in blank space inside a copyable cell', async () => {
        // Given a touch device and a copyable cell whose element extends beyond its text
        mockedCanUseTouchScreen.mockReturnValue(true);
        mockIsPressStartOnCopyableText.mockReturnValue(false);
        const copyableCell = document.createElement('span');
        copyableCell.setAttribute(`data-${CONST.COPYABLE_TEXT_ELEMENT}`, 'true');
        const {handleLongPress} = await renderTransactionItem(buildTransaction());
        const row = screen.getByHintText('View details');

        // When the user long-presses the cell element outside the text glyphs
        fireEvent(row, 'touchStart', {target: copyableCell});
        fireEvent(row, 'pressIn', {target: copyableCell});
        fireEvent(row, 'longPress');

        // Then the row action remains available instead of treating the blank area as selectable text
        expect(handleLongPress).toHaveBeenCalledWith(TRANSACTION_ID);
    });

    it('should clear the reject error when it is dismissed', async () => {
        // Given: An expense left behind by a reject the server refused
        await renderTransactionItem(buildTransactionWithRejectError());

        // When: The user dismisses the error
        fireEvent.press(screen.getByLabelText('Dismiss'));
        await waitForBatchedUpdatesWithAct();

        // Then: The error is cleared and the transaction is preserved, so the expense will reappear in
        // the report it was actually moved to once the report pin is dropped
        const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`);
        expect(transaction?.errorFields?.reject).toBeFalsy();
        expect(transaction).toBeTruthy();
    });
});
