import {act, renderHook} from '@testing-library/react-native';

import useSavedAmountInput from '@components/ReportActionItem/MoneyRequestViewFields/useSavedAmountInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import createMock from '../../utils/createMock';

// The discard prompt needs a navigator, and these tests only cover what the input holds and saves.
jest.mock('@hooks/useDiscardChangesConfirmation', () => ({
    __esModule: true,
    default: () => ({suppressDiscardPrompt: jest.fn()}),
}));

describe('useSavedAmountInput', () => {
    it('blurs the input on Enter, so the typed amount is saved the way leaving the input saves it', () => {
        // Given an amount input the user is typing in, which submits rather than blurs on Enter
        const blur = jest.fn();
        const {result} = renderHook(() => useSavedAmountInput({amount: 1000, currency: 'USD', decimals: 2, getAmountError: () => '', onSave: jest.fn()}));
        result.current.inputRef.current = createMock<BaseTextInputRef>({blur, isFocused: () => true});

        // When Enter submits the input
        act(() => result.current.blurInput());

        // Then the input is blurred, which runs the save on blur
        expect(blur).toHaveBeenCalledTimes(1);
    });

    it('starts empty for a placeholder amount and saves a typed amount equal to it', () => {
        // Given the zero amount of a receipt being scanned, which stands in for an amount nobody has entered yet
        const onSave = jest.fn();
        const {result} = renderHook(() => useSavedAmountInput({amount: 0, isAmountPlaceholder: true, currency: 'USD', decimals: 2, getAmountError: () => '', onSave}));

        // Then the input shows nothing rather than the placeholder zero
        expect(result.current.inputValue).toBe('');

        // When the user types zero and leaves the input
        act(() => result.current.startEditing());
        act(() => result.current.applyTypedAmount('0'));
        act(() => result.current.saveTypedAmount());

        // Then it is saved, since zero is now what the user entered and not an unchanged amount
        expect(onSave).toHaveBeenCalledWith(0);
    });

    it('stays empty when a placeholder amount input is left without an amount', () => {
        // Given the empty input of a receipt whose scan failed
        const onSave = jest.fn();
        const {result} = renderHook(() => useSavedAmountInput({amount: 0, isAmountPlaceholder: true, currency: 'USD', decimals: 2, getAmountError: () => '', onSave}));

        // When the user types an amount, clears it and leaves the input
        act(() => result.current.startEditing());
        act(() => result.current.applyTypedAmount('12'));
        act(() => result.current.applyTypedAmount(''));
        act(() => result.current.saveTypedAmount());

        // Then nothing is saved and the input does not fall back to the placeholder zero
        expect(onSave).not.toHaveBeenCalled();
        expect(result.current.inputValue).toBe('');
    });

    it('shows the scanned amount once it replaces the placeholder', () => {
        // Given the empty input of a receipt being scanned
        const onSave = jest.fn();
        const {result, rerender} = renderHook(
            ({amount, isAmountPlaceholder}: {amount: number; isAmountPlaceholder: boolean}) =>
                useSavedAmountInput({amount, isAmountPlaceholder, currency: 'USD', decimals: 2, getAmountError: () => '', onSave}),
            {initialProps: {amount: 0, isAmountPlaceholder: true}},
        );

        // When the scan finishes with an amount
        rerender({amount: 1250, isAmountPlaceholder: false});

        // Then the input shows it without saving anything
        expect(result.current.inputValue).toBe('12.50');
        expect(onSave).not.toHaveBeenCalled();
    });
});
