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

jest.mock('@hooks/useUpdateTransactionTaxAmount', () => () => ({updateTaxAmount: mockUpdateTaxAmount}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, preferredLocale: 'en'}));
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({getCurrencyDecimals: () => 2, convertToDisplayString: (amount: number) => `${amount}`}),
}));
jest.mock('@libs/TransactionUtils', () => ({getCalculatedTaxAmount: () => 95}));

describe('TaxAmountInputField', () => {
    beforeEach(() => mockUpdateTaxAmount.mockClear());

    const renderField = (taxAmount = -95) =>
        render(
            <NavigationContainer>
                <TaxAmountInputField
                    transaction={createMock<Transaction>({transactionID: 'refund-tax', amount: 1000, taxAmount: -taxAmount})}
                    updateParams={createMock<MoneyRequestUpdateParams>({})}
                    policy={undefined}
                    taxAmount={taxAmount}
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
        fireEvent(screen.getByLabelText('Tax amount'), 'focus');
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then no API write changes the saved tax
        expect(mockUpdateTaxAmount).not.toHaveBeenCalled();
    });

    it.each([
        {typedAmount: '-0.40', expected: -40},
        {typedAmount: '0.40', expected: 40},
        {typedAmount: '-0.95', expected: -95},
        {typedAmount: '0.95', expected: 95},
        {typedAmount: '0', expected: 0},
    ])('saves valid tax $typedAmount without losing its sign', ({typedAmount, expected}) => {
        // Given an inline refund tax input below the calculated limit
        renderField(-20);

        // When a signed tax within the limit is entered and the input loses focus
        fireEvent(screen.getByLabelText('Tax amount'), 'focus');
        fireEvent.changeText(screen.getByLabelText('Tax amount'), typedAmount);
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then the write receives the signed amount, including either exact limit and zero
        expect(mockUpdateTaxAmount).toHaveBeenCalledWith(expected);
    });

    it('restores the saved negative tax when the input is cleared', () => {
        // Given a refund with a saved negative tax
        renderField();

        // When the input is cleared and loses focus
        fireEvent(screen.getByLabelText('Tax amount'), 'focus');
        fireEvent.changeText(screen.getByLabelText('Tax amount'), '');
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then the saved sign and amount return without a write
        expect(screen.getByLabelText('Tax amount').props.value).toBe('-0.95');
        expect(mockUpdateTaxAmount).not.toHaveBeenCalled();
    });

    it.each(['-1.00', '1.00'])('rejects tax %s whose magnitude exceeds the calculated tax', (typedAmount) => {
        // Given a tax rate that caps the magnitude at 0.95
        renderField();

        // When an amount larger than that limit is entered
        fireEvent(screen.getByLabelText('Tax amount'), 'focus');
        fireEvent.changeText(screen.getByLabelText('Tax amount'), typedAmount);
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then validation blocks the save
        expect(mockUpdateTaxAmount).not.toHaveBeenCalled();
        expect(screen.getByText('iou.error.invalidTaxAmount')).toBeOnTheScreen();
    });
});
