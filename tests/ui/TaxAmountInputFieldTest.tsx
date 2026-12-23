/** Tests nonnegative inline tax edits and the tax limit without making expense API writes. */
import {fireEvent, render, screen} from '@testing-library/react-native';

import TaxAmountInputField from '@components/ReportActionItem/MoneyRequestViewFields/TaxAmountInputField';

import type {MoneyRequestUpdateParams} from '@hooks/useMoneyRequestUpdateParams';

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

    const renderField = () =>
        render(
            <NavigationContainer>
                <TaxAmountInputField
                    transaction={createMock<Transaction>({transactionID: 'refund-tax', amount: 1000, taxAmount: 95})}
                    updateParams={createMock<MoneyRequestUpdateParams>({})}
                    policy={undefined}
                    taxAmount={95}
                    currency="USD"
                    label="Tax amount"
                />
            </NavigationContainer>,
        );

    it('does not save when an unchanged tax magnitude loses focus', () => {
        // Given a refund whose saved tax is edited as a nonnegative magnitude
        renderField();
        expect(screen.getByLabelText('Tax amount').props.value).toBe('0.95');

        // When the input is focused and left without an edit
        fireEvent(screen.getByLabelText('Tax amount'), 'focus');
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then no API write changes the saved tax
        expect(mockUpdateTaxAmount).not.toHaveBeenCalled();
    });

    it('saves a valid tax magnitude without changing its sign', () => {
        // Given an inline refund tax input
        renderField();

        // When a smaller nonnegative tax is entered and the input loses focus
        fireEvent(screen.getByLabelText('Tax amount'), 'focus');
        fireEvent.changeText(screen.getByLabelText('Tax amount'), '0.40');
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then the write receives the nonnegative magnitude, as on the tax amount page
        expect(mockUpdateTaxAmount).toHaveBeenCalledWith(40);
    });

    it.each(['-', '-0.40'])('rejects negative tax input %s', (typedAmount) => {
        // Given a nonnegative tax input
        renderField();

        // When a minus sign or negative amount is typed or pasted
        fireEvent(screen.getByLabelText('Tax amount'), 'focus');
        fireEvent.changeText(screen.getByLabelText('Tax amount'), typedAmount);
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then the input retains its saved magnitude without a write
        expect(screen.getByLabelText('Tax amount').props.value).toBe('0.95');
        expect(mockUpdateTaxAmount).not.toHaveBeenCalled();
    });

    it('rejects a tax amount that exceeds the calculated tax', () => {
        // Given a tax rate that caps the magnitude at 0.95
        renderField();

        // When an amount larger than that limit is entered
        fireEvent(screen.getByLabelText('Tax amount'), 'focus');
        fireEvent.changeText(screen.getByLabelText('Tax amount'), '1.00');
        fireEvent(screen.getByLabelText('Tax amount'), 'blur');

        // Then validation blocks the save
        expect(mockUpdateTaxAmount).not.toHaveBeenCalled();
        expect(screen.getByText('iou.error.invalidTaxAmount')).toBeOnTheScreen();
    });
});
