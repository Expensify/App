import {act, fireEvent, render, screen} from '@testing-library/react-native';

import type {AmountEditingRef} from '@components/AmountEditingController';
import AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import type {AmountFormInlineProps} from '@components/AmountFormAdapters/AmountFormInline';
import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import currencyList from '../unit/currencyList.json';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: jest.fn(() => true),
    useNavigation: jest.fn(() => ({
        navigate: jest.fn(),
        addListener: jest.fn(() => jest.fn()),
    })),
    useRoute: jest.fn(() => ({key: '', name: '', params: {}})),
}));

function wrapForm(props: AmountFormInlineProps = {}) {
    return (
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <AmountFormInline {...props} />
        </ComposeProviders>
    );
}

function renderForm(props: AmountFormInlineProps = {}) {
    return render(wrapForm(props));
}

// These tests pin the behavior of the inline adapter, which renders AmountFormField.
describe('AmountFormInline', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    describe('without a currency button', () => {
        it('renders the currency symbol as a prefix', async () => {
            // Given an AmountFormInline for USD without a currency button
            // When the form renders
            renderForm({value: '10', currency: 'USD', label: 'Amount'});
            await waitForBatchedUpdatesWithAct();

            // Then the value renders with the currency symbol as a prefix and no currency button
            expect(screen.getByDisplayValue('10')).toBeOnTheScreen();
            expect(screen.getByText('$')).toBeOnTheScreen();
            expect(screen.queryByText('USD')).toBeNull();
        });

        it('accepts and reports a value within the currency precision', async () => {
            // Given an AmountFormInline for USD (2 decimal places)
            const onInputChange = jest.fn();
            renderForm({value: '10', currency: 'USD', label: 'Amount', onInputChange});
            await waitForBatchedUpdatesWithAct();

            // When the user enters a value with 2 decimal places
            fireEvent.changeText(screen.getByDisplayValue('10'), '10.25');
            await waitForBatchedUpdatesWithAct();

            // Then the change is accepted and reported
            expect(onInputChange).toHaveBeenLastCalledWith('10.25');
            expect(screen.getByDisplayValue('10.25')).toBeOnTheScreen();
        });

        it('rejects a value exceeding the currency precision', async () => {
            // Given an AmountFormInline for USD (2 decimal places) with a valid value
            const onInputChange = jest.fn();
            renderForm({value: '10.25', currency: 'USD', label: 'Amount', onInputChange});
            await waitForBatchedUpdatesWithAct();

            // When the user enters a value with 3 decimal places
            fireEvent.changeText(screen.getByDisplayValue('10.25'), '10.253');
            await waitForBatchedUpdatesWithAct();

            // Then the change is rejected and the previous value stays
            expect(onInputChange).not.toHaveBeenCalled();
            expect(screen.getByDisplayValue('10.25')).toBeOnTheScreen();
        });

        it('rejects decimals for a zero-decimal currency', async () => {
            // Given an AmountFormInline for JPY (0 decimal places)
            const onInputChangeJPY = jest.fn();
            renderForm({value: '10', currency: 'JPY', label: 'Amount', onInputChange: onInputChangeJPY});
            await waitForBatchedUpdatesWithAct();

            // When the user enters a decimal value for a zero-decimal currency
            fireEvent.changeText(screen.getByDisplayValue('10'), '10.5');
            await waitForBatchedUpdatesWithAct();

            // Then the change is rejected
            expect(onInputChangeJPY).not.toHaveBeenCalled();
            expect(screen.getByDisplayValue('10')).toBeOnTheScreen();
        });

        it('honors the decimals override', async () => {
            // Given an AmountFormInline with a 3 decimal places override, like the distance rate pages
            const onInputChange = jest.fn();
            renderForm({value: '1', currency: 'USD', decimals: 3, onInputChange});
            await waitForBatchedUpdatesWithAct();

            // When the user types three decimal places
            fireEvent.changeText(screen.getByDisplayValue('1'), '1.125');
            await waitForBatchedUpdatesWithAct();

            // Then the override is respected instead of the 2 decimal places of USD
            expect(onInputChange).toHaveBeenLastCalledWith('1.125');
        });

        it('forwards the label as the accessibility label', async () => {
            // Given an AmountFormInline with a custom label, which differs from the default amount label
            // When the form renders
            renderForm({value: '10', label: 'Rate'});
            await waitForBatchedUpdatesWithAct();

            // Then the input is reachable by that label, so screen readers announce the field correctly
            expect(screen.getByLabelText('Rate')).toBeOnTheScreen();
        });

        it('hides the currency symbol with hideCurrencySymbol', async () => {
            // Given an AmountFormInline that hides the symbol, as ChronosScheduleOOOPage does for a duration
            // When the form renders
            renderForm({value: '10', currency: 'USD', hideCurrencySymbol: true});
            await waitForBatchedUpdatesWithAct();

            // Then no symbol prefix renders, because the value is not a money amount
            expect(screen.getByDisplayValue('10')).toBeOnTheScreen();
            expect(screen.queryByText('$')).toBeNull();
        });

        it('forwards the ref to the text input so FormProvider can focus it', async () => {
            // Given an AmountFormInline with an object ref
            const ref = React.createRef<BaseTextInputRef>();

            // When it mounts with the ref
            renderForm({value: '10', ref});
            await waitForBatchedUpdatesWithAct();

            // Then the ref exposes focus and measureLayout, which FormProvider needs to focus and scroll to the field on errors
            expect(typeof ref.current?.focus).toBe('function');
            expect(typeof ref.current?.measureLayout).toBe('function');
        });

        it('renders the error text', async () => {
            // Given an AmountFormInline with an error
            // When the form renders
            renderForm({value: '10', errorText: 'Invalid amount'});
            await waitForBatchedUpdatesWithAct();

            // Then the error text is displayed, so the user knows why the form cannot be submitted
            expect(screen.getByText('Invalid amount')).toBeOnTheScreen();
        });

        it('forwards blur and focus', async () => {
            // Given a rendered AmountFormInline with focus callbacks
            const onBlur = jest.fn();
            const onFocus = jest.fn();
            renderForm({value: '10', onBlur, onFocus});
            await waitForBatchedUpdatesWithAct();

            // When the input receives and loses focus
            fireEvent(screen.getByDisplayValue('10'), 'focus');
            fireEvent(screen.getByDisplayValue('10'), 'blur');

            // Then both callbacks are forwarded, which LimitTypeStep relies on for onFocus
            expect(onFocus).toHaveBeenCalledTimes(1);
            expect(onBlur).toHaveBeenCalledTimes(1);
        });

        it('forwards submit editing', async () => {
            // Given an AmountFormInline with an onSubmitEditing callback
            const onSubmitEditing = jest.fn();
            renderForm({value: '10', onSubmitEditing});
            await waitForBatchedUpdatesWithAct();

            // When the user submits from the keyboard
            fireEvent(screen.getByDisplayValue('10'), 'submitEditing');

            // Then the callback is forwarded, so FormProvider can submit the form from the return key
            expect(onSubmitEditing).toHaveBeenCalledTimes(1);
        });

        it('reads the current value through numberFormRef', async () => {
            // Given an AmountFormInline with a numberFormRef
            const numberFormRef = React.createRef<AmountEditingRef>();

            // When the form renders with a value
            renderForm({value: '10', numberFormRef});
            await waitForBatchedUpdatesWithAct();

            // Then getNumber returns that value, so parents can read the amount without tracking it
            expect(numberFormRef.current?.getNumber()).toBe('10');
        });

        it('updates the value imperatively through numberFormRef', async () => {
            // Given a rendered AmountFormInline with a numberFormRef
            const numberFormRef = React.createRef<AmountEditingRef>();
            const onInputChange = jest.fn();
            renderForm({value: '10', numberFormRef, onInputChange});
            await waitForBatchedUpdatesWithAct();

            // When updateNumber replaces the value imperatively
            act(() => {
                numberFormRef.current?.updateNumber('25');
            });
            await waitForBatchedUpdatesWithAct();

            // Then the value updates without notifying onInputChange, so an imperative update does not echo back into the form
            expect(numberFormRef.current?.getNumber()).toBe('25');
            expect(screen.getByDisplayValue('25')).toBeOnTheScreen();
            expect(onInputChange).not.toHaveBeenCalled();
        });
    });

    describe('with a currency button', () => {
        it('renders the composed currency button and forwards button clicks', async () => {
            // Given an AmountFormInline with the trailing currency button enabled
            const onCurrencyButtonPress = jest.fn();
            renderForm({value: '10', currency: 'USD', shouldShowCurrencyButton: true, onCurrencyButtonPress});
            await waitForBatchedUpdatesWithAct();

            // Then the currency button renders inside the input
            const currencyButton = screen.getByText('USD');
            expect(currencyButton).toBeOnTheScreen();

            // When the currency button is pressed
            fireEvent.press(currencyButton);
            await waitForBatchedUpdatesWithAct();

            // Then the currency callback is invoked
            expect(onCurrencyButtonPress).toHaveBeenCalledTimes(1);
        });

        it('supports custom currencyButtonLabel (such as duration units)', async () => {
            // Given an AmountFormInline configured with a custom button label
            const onCurrencyButtonPress = jest.fn();

            // When the form is rendered
            renderForm({
                value: '2',
                currency: 'USD',
                shouldShowCurrencyButton: true,
                currencyButtonLabel: 'hours',
                onCurrencyButtonPress,
            });
            await waitForBatchedUpdatesWithAct();

            // Then the custom button label renders
            expect(screen.getByText('hours')).toBeOnTheScreen();
            expect(screen.queryByText('USD')).toBeNull();
        });

        it('skips forwarding blur while the currency picker is opening or open and resumes after it closes', async () => {
            // Given a focused AmountFormInline with a currency button and an onBlur callback
            const onBlur = jest.fn();
            const onCurrencyButtonPress = jest.fn();
            const {rerender} = renderForm({
                value: '',
                currency: CONST.CURRENCY.USD,
                label: 'Amount',
                shouldShowCurrencyButton: true,
                isCurrencyPickerVisible: false,
                onCurrencyButtonPress,
                onBlur,
            });
            await waitForBatchedUpdatesWithAct();

            const input = screen.getByLabelText('Amount');
            fireEvent(input, 'focus');

            // When the user presses the currency button and the input blurs before the picker visibility prop commits
            fireEvent.press(screen.getByText(CONST.CURRENCY.USD));
            fireEvent(input, 'blur');

            // Then onBlur is not forwarded
            expect(onBlur).not.toHaveBeenCalled();

            // When the picker stays visible and another blur fires
            rerender(
                wrapForm({
                    value: '',
                    currency: CONST.CURRENCY.USD,
                    label: 'Amount',
                    shouldShowCurrencyButton: true,
                    isCurrencyPickerVisible: true,
                    onCurrencyButtonPress,
                    onBlur,
                }),
            );
            await waitForBatchedUpdatesWithAct();
            fireEvent(input, 'blur');

            // Then onBlur is still not forwarded
            expect(onBlur).not.toHaveBeenCalled();

            // When the picker closes and the user focuses and blurs the input normally
            rerender(
                wrapForm({
                    value: '',
                    currency: CONST.CURRENCY.USD,
                    label: 'Amount',
                    shouldShowCurrencyButton: true,
                    isCurrencyPickerVisible: false,
                    onCurrencyButtonPress,
                    onBlur,
                }),
            );
            await waitForBatchedUpdatesWithAct();
            fireEvent(input, 'focus');
            fireEvent(input, 'blur');

            // Then onBlur forwards normally
            expect(onBlur).toHaveBeenCalledTimes(1);
        });

        it('treats focus moving between the input and currency button as staying within the field', async () => {
            // Given a focused AmountFormInline with a currency button and an onBlur callback
            const onBlur = jest.fn();
            const onCurrencyButtonPress = jest.fn();
            const inputRef = React.createRef<BaseTextInputRef>();
            const currencyButtonLabel = `Select a currency, ${CONST.CURRENCY.USD}`;
            renderForm({
                value: '',
                currency: CONST.CURRENCY.USD,
                label: 'Amount',
                shouldShowCurrencyButton: true,
                isCurrencyPickerVisible: false,
                onCurrencyButtonPress,
                onBlur,
                ref: inputRef,
            });
            await waitForBatchedUpdatesWithAct();

            const input = screen.getByLabelText('Amount');
            const currencyButton = screen.getByRole(CONST.ROLE.BUTTON, {name: currencyButtonLabel});
            const mockCurrencyButtonNode: unknown = currencyButton.parent?.instance;
            expect(mockCurrencyButtonNode).toBeTruthy();
            fireEvent(input, 'focus');

            // When focus moves from the input to the currency button (for example, via Tab)
            fireEvent(input, 'blur', {nativeEvent: {relatedTarget: mockCurrencyButtonNode}});
            fireEvent(currencyButton, 'focus');

            // Then onBlur is not forwarded
            expect(onBlur).not.toHaveBeenCalled();

            // When focus moves from the currency button back to the input (for example, via Shift+Tab)
            fireEvent(currencyButton, 'blur', {nativeEvent: {relatedTarget: inputRef.current}});
            fireEvent(input, 'focus');

            // Then onBlur is still not forwarded
            expect(onBlur).not.toHaveBeenCalled();

            // When the user tabs to the currency button and opens the currency picker
            fireEvent(input, 'blur', {nativeEvent: {relatedTarget: mockCurrencyButtonNode}});
            fireEvent(currencyButton, 'focus');
            fireEvent.press(currencyButton);
            fireEvent(currencyButton, 'blur', {nativeEvent: {relatedTarget: null}});

            // Then opening the picker from the currency button does not forward onBlur
            expect(onBlur).not.toHaveBeenCalled();

            // When focus returns to the field, moves to the currency button, and then leaves to another element
            fireEvent(input, 'focus');
            fireEvent(input, 'blur', {nativeEvent: {relatedTarget: mockCurrencyButtonNode}});
            fireEvent(currencyButton, 'focus');
            fireEvent(currencyButton, 'blur', {nativeEvent: {relatedTarget: null}});

            // Then onBlur forwards once because focus left the amount field
            expect(onBlur).toHaveBeenCalledTimes(1);
        });

        it('resumes forwarding blur after the currency picker opens and closes without blurring the input', async () => {
            // Given a focused AmountFormInline with a currency button and an onBlur callback
            const onBlur = jest.fn();
            const onCurrencyButtonPress = jest.fn();
            const {rerender} = renderForm({
                value: '',
                currency: CONST.CURRENCY.USD,
                label: 'Amount',
                shouldShowCurrencyButton: true,
                isCurrencyPickerVisible: false,
                onCurrencyButtonPress,
                onBlur,
            });
            await waitForBatchedUpdatesWithAct();

            const input = screen.getByLabelText('Amount');
            fireEvent(input, 'focus');

            // When the user presses the currency button and the picker opens and closes without an intervening blur or focus
            fireEvent.press(screen.getByText(CONST.CURRENCY.USD));
            rerender(
                wrapForm({
                    value: '',
                    currency: CONST.CURRENCY.USD,
                    label: 'Amount',
                    shouldShowCurrencyButton: true,
                    isCurrencyPickerVisible: true,
                    onCurrencyButtonPress,
                    onBlur,
                }),
            );
            await waitForBatchedUpdatesWithAct();
            rerender(
                wrapForm({
                    value: '',
                    currency: CONST.CURRENCY.USD,
                    label: 'Amount',
                    shouldShowCurrencyButton: true,
                    isCurrencyPickerVisible: false,
                    onCurrencyButtonPress,
                    onBlur,
                }),
            );
            await waitForBatchedUpdatesWithAct();

            // When the input later blurs normally
            fireEvent(input, 'blur');

            // Then onBlur forwards once because closing the picker cleared the pending open flag
            expect(onBlur).toHaveBeenCalledTimes(1);
        });

        it('skips forwarding blur when Button blurs itself on press before calling onPress, and restores blur after a cancelled press', async () => {
            // Given an AmountFormInline whose currency button has keyboard focus after tabbing from the input
            jest.useFakeTimers();
            try {
                const onBlur = jest.fn();
                const onCurrencyButtonPress = jest.fn();
                renderForm({
                    value: '',
                    currency: CONST.CURRENCY.USD,
                    label: 'Amount',
                    shouldShowCurrencyButton: true,
                    isCurrencyPickerVisible: false,
                    onCurrencyButtonPress,
                    onBlur,
                });
                await waitForBatchedUpdatesWithAct();

                const currencyButtonLabel = `Select a currency, ${CONST.CURRENCY.USD}`;
                const currencyButton = screen.getByRole(CONST.ROLE.BUTTON, {name: currencyButtonLabel});
                const unrelatedTarget = {};
                fireEvent(currencyButton, 'focus');

                // When the user activates the currency button via Space or Enter, where pressIn/pressOut and Button's self-blur run before onPress
                fireEvent(currencyButton, 'pressIn');
                fireEvent(currencyButton, 'pressOut');
                fireEvent(currencyButton, 'blur', {nativeEvent: {relatedTarget: unrelatedTarget}});
                fireEvent.press(currencyButton);

                // Then the self-blur is not forwarded and onCurrencyButtonPress runs
                expect(onBlur).not.toHaveBeenCalled();
                expect(onCurrencyButtonPress).toHaveBeenCalledTimes(1);

                // When the user focuses the currency button, starts a press, and cancels it without activating onPress
                fireEvent(currencyButton, 'focus');
                fireEvent(currencyButton, 'pressIn');
                fireEvent(currencyButton, 'pressOut');
                act(() => {
                    jest.runOnlyPendingTimers();
                });

                // When focus then leaves the currency button to an unrelated element
                fireEvent(currencyButton, 'blur', {nativeEvent: {relatedTarget: unrelatedTarget}});

                // Then the deferred reset cleared the opening flag so onBlur forwards once
                expect(onBlur).toHaveBeenCalledTimes(1);
            } finally {
                jest.useRealTimers();
            }
        });
    });

    describe('disabled', () => {
        it('locks the input and the currency button', async () => {
            // Given a disabled AmountFormInline with a currency button
            const onCurrencyButtonPress = jest.fn();
            renderForm({value: '10', currency: 'USD', disabled: true, shouldShowCurrencyButton: true, onCurrencyButtonPress});
            await waitForBatchedUpdatesWithAct();

            // When the user presses the currency button
            fireEvent.press(screen.getByText('USD'));
            await waitForBatchedUpdatesWithAct();

            // Then the callback is not invoked and the input cannot be edited
            expect(onCurrencyButtonPress).not.toHaveBeenCalled();
            expect(screen.getByDisplayValue('10').props.readOnly).toBe(true);
        });

        it('keeps the input locked when disabled is true and readOnly is false', async () => {
            // Given a disabled AmountFormInline that also receives readOnly as false
            renderForm({value: '10', currency: CONST.CURRENCY.USD, disabled: true, readOnly: false});
            await waitForBatchedUpdatesWithAct();

            // Then disabled keeps the input locked
            expect(screen.getByDisplayValue('10').props.readOnly).toBe(true);
        });
    });

    describe('readOnly', () => {
        it('locks only the text input while keeping the currency button interactive', async () => {
            // Given an AmountFormInline with readOnly enabled and a currency button
            const onCurrencyButtonPress = jest.fn();
            renderForm({value: '10', currency: CONST.CURRENCY.USD, readOnly: true, shouldShowCurrencyButton: true, onCurrencyButtonPress});
            await waitForBatchedUpdatesWithAct();

            // When the user presses the currency button
            fireEvent.press(screen.getByText(CONST.CURRENCY.USD));
            await waitForBatchedUpdatesWithAct();

            // Then the input stays locked and the currency button still invokes its handler
            expect(screen.getByDisplayValue('10').props.readOnly).toBe(true);
            expect(onCurrencyButtonPress).toHaveBeenCalledTimes(1);
        });
    });
});
