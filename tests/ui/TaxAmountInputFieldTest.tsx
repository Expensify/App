/** Tests signed inline tax edits and the magnitude limit without making expense API writes. */
import {fireEvent, render, screen} from '@testing-library/react-native';

import TaxAmountInputField from '@components/ReportActionItem/MoneyRequestViewFields/TaxAmountInputField';

import type {MoneyRequestUpdateParams} from '@hooks/useMoneyRequestUpdateParams';

import CONST from '@src/CONST';
import type {Transaction} from '@src/types/onyx';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';

import createMock from '../utils/createMock';

const mockUpdateTaxAmount = jest.fn();
const mockGetCalculatedTaxAmount = jest.fn((isNegative: boolean): number => (isNegative ? -95 : 95));
const FOCUS_EVENT = {nativeEvent: {target: 1}};

jest.mock('@hooks/useUpdateTransactionTaxAmount', () => () => ({updateTaxAmount: mockUpdateTaxAmount}));
// This fixture exercises input validation, not the navigator's discard prompt.
jest.mock('@hooks/useDiscardChangesConfirmation', () => ({
    __esModule: true,
    default: () => ({suppressDiscardPrompt: jest.fn()}),
}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string, amount: string) => `${key}: ${amount}`, preferredLocale: 'en'}));
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({getCurrencyDecimals: () => 2, convertToDisplayString: (amount: number) => `${amount}`}),
}));
jest.mock('@libs/TransactionUtils', () => ({
    getCalculatedTaxAmount: (
        _policy: unknown,
        transaction: Transaction,
        _currency: string,
        _decimals: number,
        isFromExpenseReport: boolean,
        isFromTrackedExpense: boolean,
        allowNegative: boolean,
    ) => mockGetCalculatedTaxAmount((isFromExpenseReport || isFromTrackedExpense || allowNegative) && transaction.amount > 0),
}));

describe('TaxAmountInputField', () => {
    beforeEach(() => {
        mockUpdateTaxAmount.mockClear();
        mockGetCalculatedTaxAmount.mockImplementation((isNegative: boolean) => (isNegative ? -95 : 95));
    });

    const renderField = ({taxAmount = -95, expenseAmount = -1000, isFromExpenseReport = true, isFromTrackedExpense = false} = {}) =>
        render(
            <NavigationContainer>
                <TaxAmountInputField
                    transaction={createMock<Transaction>({transactionID: 'refund-tax', amount: -expenseAmount, taxAmount: -taxAmount})}
                    updateParams={createMock<MoneyRequestUpdateParams>({})}
                    policy={undefined}
                    taxAmount={taxAmount}
                    isFromExpenseReport={isFromExpenseReport}
                    isFromTrackedExpense={isFromTrackedExpense}
                    currency={CONST.CURRENCY.USD}
                    label="Tax amount"
                />
            </NavigationContainer>,
        );

    it('does not save when an unchanged negative tax loses focus', () => {
        // Given a refund whose saved tax is negative
        renderField();
        expect(screen.getByLabelText('Tax amount').props.value).toBe('-0.95');

        // When the input is focused and left without an edit
        fireEvent(screen.getByLabelText('Tax amount'), 'focus', FOCUS_EVENT);
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then no API write changes the saved tax
        expect(mockUpdateTaxAmount).not.toHaveBeenCalled();
    });

    it.each([
        {expenseAmount: -1000, typedAmount: '-0.40', expected: -40},
        {expenseAmount: 1000, typedAmount: '0.40', expected: 40},
        {expenseAmount: -1000, typedAmount: '-0.95', expected: -95},
        {expenseAmount: 1000, typedAmount: '0.95', expected: 95},
        {expenseAmount: -1000, typedAmount: '0', expected: 0},
        {expenseAmount: 1000, typedAmount: '0', expected: 0},
    ])('saves valid tax $typedAmount for expense $expenseAmount', ({expenseAmount, typedAmount, expected}) => {
        // Given an inline tax input below the calculated limit
        renderField({taxAmount: expenseAmount < 0 ? -20 : 20, expenseAmount});

        // When a signed tax within the limit is entered and the input loses focus
        fireEvent(screen.getByLabelText('Tax amount'), 'focus', FOCUS_EVENT);
        fireEvent.changeText(screen.getByLabelText('Tax amount'), typedAmount);
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then the write receives the signed amount, including either exact limit and zero
        expect(mockUpdateTaxAmount).toHaveBeenCalledWith(expected);
    });

    it('restores the saved negative tax when the input is cleared', () => {
        // Given a refund with a saved negative tax
        renderField();

        // When the input is cleared and loses focus
        fireEvent(screen.getByLabelText('Tax amount'), 'focus', FOCUS_EVENT);
        fireEvent.changeText(screen.getByLabelText('Tax amount'), '');
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then the saved sign and amount return without a write
        expect(screen.getByLabelText('Tax amount').props.value).toBe('-0.95');
        expect(mockUpdateTaxAmount).not.toHaveBeenCalled();
    });

    it.each([
        {expenseAmount: -1000, typedAmount: '0.40', limit: -95},
        {expenseAmount: -1000, typedAmount: '0.95', limit: -95},
        {expenseAmount: -1000, typedAmount: '-1.00', limit: -95},
        {expenseAmount: -1000, typedAmount: '1.00', limit: -95},
        {expenseAmount: 1000, typedAmount: '-0.40', limit: 95},
        {expenseAmount: 1000, typedAmount: '-0.95', limit: 95},
        {expenseAmount: 1000, typedAmount: '1.00', limit: 95},
        {expenseAmount: 1000, typedAmount: '-1.00', limit: 95},
    ])('rejects invalid tax $typedAmount for expense $expenseAmount and shows signed limit $limit', ({expenseAmount, typedAmount, limit}) => {
        // Given an expense with zero saved tax, so its tax cannot determine the sign
        renderField({taxAmount: 0, expenseAmount});

        // When tax has the wrong sign or exceeds the allowed magnitude
        fireEvent(screen.getByLabelText('Tax amount'), 'focus', FOCUS_EVENT);
        fireEvent.changeText(screen.getByLabelText('Tax amount'), typedAmount);
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then validation blocks the save and reports a limit with the expense's sign
        expect(mockUpdateTaxAmount).not.toHaveBeenCalled();
        expect(screen.getByText(`iou.error.invalidTaxAmount: ${limit}`)).toBeOnTheScreen();
    });

    it.each([
        {expenseAmount: -1000, typedAmount: '-0.40', expected: -40},
        {expenseAmount: 1000, typedAmount: '0.40', expected: 40},
    ])('uses expense $expenseAmount to validate a tax edit from zero', ({expenseAmount, typedAmount, expected}) => {
        // Given zero saved tax, which has no sign of its own
        renderField({taxAmount: 0, expenseAmount});

        // When tax matching the expense sign is entered
        fireEvent(screen.getByLabelText('Tax amount'), 'focus', FOCUS_EVENT);
        fireEvent.changeText(screen.getByLabelText('Tax amount'), typedAmount);
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then the signed tax is saved
        expect(mockUpdateTaxAmount).toHaveBeenCalledWith(expected);
    });

    it.each([
        {typedAmount: '-0.40', shouldSave: true},
        {typedAmount: '0.40', shouldSave: false},
    ])('uses tracked-expense context to validate tax $typedAmount', ({typedAmount, shouldSave}) => {
        // Given an unreported refund with no saved tax and no expense report
        renderField({taxAmount: 0, expenseAmount: -1000, isFromExpenseReport: false, isFromTrackedExpense: true});

        // When tax is entered and saved
        fireEvent(screen.getByLabelText('Tax amount'), 'focus', FOCUS_EVENT);
        fireEvent.changeText(screen.getByLabelText('Tax amount'), typedAmount);
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then tracked context supplies the negative limit without an explicit displayed amount
        if (shouldSave) {
            expect(mockUpdateTaxAmount).toHaveBeenCalledWith(-40);
        } else {
            expect(mockUpdateTaxAmount).not.toHaveBeenCalled();
            expect(screen.getByText('iou.error.invalidTaxAmount: -95')).toBeOnTheScreen();
        }
    });

    it.each(['-0.01', '0.01'])('rejects nonzero tax %s when the calculated limit is zero', (typedAmount) => {
        // Given a zero expense with no calculated tax
        mockGetCalculatedTaxAmount.mockReturnValue(0);
        renderField({taxAmount: 0, expenseAmount: 0});

        // When any nonzero tax is entered
        fireEvent(screen.getByLabelText('Tax amount'), 'focus', FOCUS_EVENT);
        fireEvent.changeText(screen.getByLabelText('Tax amount'), typedAmount);
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then the save is blocked and the error shows plain zero
        expect(mockUpdateTaxAmount).not.toHaveBeenCalled();
        expect(screen.getByText('iou.error.invalidTaxAmount: 0')).toBeOnTheScreen();
    });
});
