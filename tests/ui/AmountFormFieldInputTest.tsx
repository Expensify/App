import {act, fireEvent, render, screen} from '@testing-library/react-native';

import AmountFormField, {useAmountFormFieldActions} from '@components/AmountFormField';
import type {AmountFormFieldRef, AmountFormFieldInputProps} from '@components/AmountFormField';
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {PressableWithoutFeedback} from '@components/Pressable';
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import CONST from '@src/CONST';

import * as NativeNavigation from '@react-navigation/native';
import React from 'react';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: jest.fn(() => true),
    useNavigation: jest.fn(() => ({
        navigate: jest.fn(),
        addListener: jest.fn(() => jest.fn()),
    })),
}));

const mockUseIsFocused = jest.mocked(NativeNavigation.useIsFocused);

type RootProps = {
    value?: string;
    allowNegative?: boolean;
    decimals?: number;
    maxLength?: number;
    errorText?: string;
    onInputChange?: jest.Mock;
    ref?: React.Ref<AmountFormFieldRef>;
};

function renderAmountFormFieldInput(inputProps: Partial<AmountFormFieldInputProps> = {}, rootProps: RootProps = {}, children?: React.ReactNode) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <AmountFormField {...rootProps}>
                <AmountFormField.Input {...inputProps} />
                {children}
            </AmountFormField>
        </ComposeProviders>,
    );
}

function ToggleSignButton() {
    const {toggleSign} = useAmountFormFieldActions();
    return (
        <PressableWithoutFeedback
            accessibilityLabel="toggle sign"
            role="button"
            testID="toggle-sign-button"
            onPress={toggleSign}
            sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
        />
    );
}

const INPUT_TEST_ID = 'number-form-input';

// Only an empty external value resets editing state; clearing selection keeps the caret within the cleared text.
describe('AmountFormField external reset handling', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    it('clears the value and collapses the selection when the root value resets externally', async () => {
        // Given an AmountFormField.Input with value "1234" and the caret at the end
        const {rerender} = renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '1234', decimals: 2});
        await waitForBatchedUpdatesWithAct();

        const input = screen.getByTestId(INPUT_TEST_ID);

        fireEvent(input, 'selectionChange', {
            nativeEvent: {selection: {start: 4, end: 4}},
        });
        await waitForBatchedUpdatesWithAct();

        expect(input.props.selection).toEqual({start: 4, end: 4});

        // When the root value resets externally to an empty string
        rerender(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <AmountFormField
                    value=""
                    decimals={2}
                >
                    <AmountFormField.Input testID={INPUT_TEST_ID} />
                </AmountFormField>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the value clears and the selection collapses to the start
        expect(screen.getByDisplayValue('')).toBeOnTheScreen();
        expect(screen.getByTestId(INPUT_TEST_ID).props.selection).toEqual({start: 0, end: 0});
    });

    it('keeps the displayed value when the root value changes externally to another non-empty value', async () => {
        // Given an AmountFormField.Input with value "1234"
        const {rerender} = renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '1234', decimals: 2});
        await waitForBatchedUpdatesWithAct();

        // When the root value changes externally to "12"
        rerender(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <AmountFormField
                    value="12"
                    decimals={2}
                >
                    <AmountFormField.Input testID={INPUT_TEST_ID} />
                </AmountFormField>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the editing state is preserved, matching NumberWithSymbolForm; external pushes must use updateNumber
        expect(screen.getByDisplayValue('1234')).toBeOnTheScreen();
    });
});

describe('AmountFormField navigation focus selection handling', () => {
    afterEach(() => {
        jest.clearAllMocks();
        mockUseIsFocused.mockReturnValue(true);
    });

    it('collapses the selection onto the end when focus is regained', async () => {
        // Given an input with a partial text selection
        const {rerender} = renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '1234'});
        await waitForBatchedUpdatesWithAct();

        const input = screen.getByTestId(INPUT_TEST_ID);
        fireEvent(input, 'selectionChange', {
            nativeEvent: {selection: {start: 1, end: 3}},
        });
        await waitForBatchedUpdatesWithAct();

        expect(input.props.selection).toEqual({start: 1, end: 3});

        // When the screen loses focus and then regains it
        mockUseIsFocused.mockReturnValue(false);
        rerender(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <AmountFormField value="1234">
                    <AmountFormField.Input testID={INPUT_TEST_ID} />
                </AmountFormField>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        mockUseIsFocused.mockReturnValue(true);
        rerender(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <AmountFormField value="1234">
                    <AmountFormField.Input testID={INPUT_TEST_ID} />
                </AmountFormField>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the selection collapses to the end of the value
        expect(screen.getByTestId(INPUT_TEST_ID).props.selection).toEqual({start: 3, end: 3});
    });
});

describe('AmountFormField.Input', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    it('adds a leading zero when the value begins with a decimal separator', async () => {
        const onInputChange = jest.fn();

        // Given an empty AmountFormField.Input
        renderAmountFormFieldInput({}, {decimals: 2, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When the user enters a value starting with a decimal separator
        fireEvent.changeText(screen.getByDisplayValue(''), '.5');
        await waitForBatchedUpdatesWithAct();

        // Then a leading zero is added
        expect(onInputChange).toHaveBeenLastCalledWith('0.5');
        expect(screen.getByDisplayValue('0.5')).toBeOnTheScreen();
    });

    it('normalizes spaces and comma separators before notifying the root', async () => {
        const onInputChange = jest.fn();

        // Given an empty AmountFormField.Input
        renderAmountFormFieldInput({}, {decimals: 2, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When the user enters a value with spaces and comma separators
        fireEvent.changeText(screen.getByDisplayValue(''), '1 2,5');
        await waitForBatchedUpdatesWithAct();

        // Then the value is normalized before notifying the root
        expect(onInputChange).toHaveBeenLastCalledWith('12.5');
        expect(screen.getByDisplayValue('12.5')).toBeOnTheScreen();
    });

    it('accepts a pasted value with thousands separators when a period is present', async () => {
        const onInputChange = jest.fn();

        // Given an empty AmountFormField.Input with two decimal places
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '', decimals: 2, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When a value with thousands separators and a period is pasted
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '1,234.56');
        await waitForBatchedUpdatesWithAct();

        // Then the commas are stripped as thousands separators
        expect(onInputChange).toHaveBeenLastCalledWith('1234.56');
        expect(screen.getByDisplayValue('1234.56')).toBeOnTheScreen();
    });

    it('rejects values that exceed the configured decimal precision', async () => {
        const onInputChange = jest.fn();

        // Given an AmountFormField.Input with zero decimal places and value "12"
        renderAmountFormFieldInput({}, {value: '12', decimals: 0, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When the user enters a value with decimal places
        fireEvent.changeText(screen.getByDisplayValue('12'), '12.5');
        await waitForBatchedUpdatesWithAct();

        // Then the change is rejected and the value stays "12"
        expect(onInputChange).not.toHaveBeenCalled();
        expect(screen.getByDisplayValue('12')).toBeOnTheScreen();
    });

    it('rejects negative values when negative input is disabled', async () => {
        const onInputChange = jest.fn();

        // Given an AmountFormField.Input with negative input disabled and value "12"
        renderAmountFormFieldInput({}, {value: '12', decimals: 2, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When the user enters a negative value
        fireEvent.changeText(screen.getByDisplayValue('12'), '-12');
        await waitForBatchedUpdatesWithAct();

        // Then the change is rejected and the value stays "12"
        expect(onInputChange).not.toHaveBeenCalled();
        expect(screen.getByDisplayValue('12')).toBeOnTheScreen();
    });

    it('accepts a signed value when negative input is enabled', async () => {
        const onInputChange = jest.fn();

        // Given an AmountFormField.Input with negative input enabled and value "12"
        renderAmountFormFieldInput({}, {value: '12', allowNegative: true, decimals: 2, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When the user enters a signed value
        fireEvent.changeText(screen.getByDisplayValue('12'), '-12');
        await waitForBatchedUpdatesWithAct();

        // Then the canonical signed value is committed inline
        expect(onInputChange).toHaveBeenLastCalledWith('-12');
        expect(screen.getByDisplayValue('-12')).toBeOnTheScreen();
    });

    it('does not forward maxLength to the native input', async () => {
        // Given maxLength set for integer validation on the root
        renderAmountFormFieldInput({}, {value: '12345678.99', decimals: 2, maxLength: 8});
        await waitForBatchedUpdatesWithAct();

        // Then maxLength is not forwarded to the native input
        expect(screen.getByDisplayValue('12345678.99').props.maxLength).toBeUndefined();
    });

    it('rejects a value with more integer digits than maxLength allows', async () => {
        const onInputChange = jest.fn();

        // Given an AmountFormField.Input with maxLength set to 2 and value "12"
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '12', decimals: 2, maxLength: 2, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When the user enters a value longer than maxLength
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '123');
        await waitForBatchedUpdatesWithAct();

        // Then the change is rejected and the value stays "12"
        expect(onInputChange).not.toHaveBeenCalled();
        expect(screen.getByDisplayValue('12')).toBeOnTheScreen();
    });

    it('accepts a value that fits within maxLength', async () => {
        const onInputChange = jest.fn();

        // Given an AmountFormField.Input with maxLength set to 2 and value "1"
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '1', decimals: 2, maxLength: 2, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When the user enters a value within maxLength
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '12');
        await waitForBatchedUpdatesWithAct();

        // Then the change is accepted
        expect(onInputChange).toHaveBeenLastCalledWith('12');
        expect(screen.getByDisplayValue('12')).toBeOnTheScreen();
    });

    it('strips decimals from the value when the decimals prop changes to a lower precision', async () => {
        const onInputChange = jest.fn();

        // Given an AmountFormField.Input with two decimal places and value "1.25"
        const {rerender} = renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '1.25', decimals: 2, onInputChange});
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByDisplayValue('1.25')).toBeOnTheScreen();

        // When the decimals prop changes to zero
        rerender(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <AmountFormField
                    value="1.25"
                    decimals={0}
                    onInputChange={onInputChange}
                >
                    <AmountFormField.Input testID={INPUT_TEST_ID} />
                </AmountFormField>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the decimals are stripped and the parent is notified
        expect(screen.getByDisplayValue('1')).toBeOnTheScreen();
        expect(onInputChange).toHaveBeenLastCalledWith('1');
    });

    it('strips decimals at mount when the value is invalid for the decimals prop', async () => {
        const onInputChange = jest.fn();

        // Given a value mounted with more decimal places than the root allows
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '1.25', decimals: 0, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // Then the decimals are stripped at mount and the parent is notified, matching NumberWithSymbolForm
        expect(screen.getByDisplayValue('1')).toBeOnTheScreen();
        expect(onInputChange).toHaveBeenLastCalledWith('1');
    });

    it('renders the inline error and forwards blur and the text-input ref', async () => {
        const inputRef = React.createRef<BaseTextInputRef>();
        const onBlur = jest.fn();

        // Given an AmountFormField.Input with an error message, onBlur, and a ref
        renderAmountFormFieldInput({prefixCharacter: '$', label: 'Amount', onBlur, ref: inputRef}, {value: '10', errorText: 'Invalid text number'});
        await waitForBatchedUpdatesWithAct();

        expect(inputRef.current).toBeTruthy();
        expect(screen.getByText('Invalid text number')).toBeOnTheScreen();

        // When the input blurs
        fireEvent(screen.getByDisplayValue('10'), 'blur');

        // Then onBlur is forwarded from the primitive
        expect(onBlur).toHaveBeenCalledTimes(1);
    });

    it('exposes the imperative number API without notifying the root on updateNumber', async () => {
        const ref = React.createRef<AmountFormFieldRef>();
        const onInputChange = jest.fn();

        // Given an AmountFormField.Input with value "10", zero decimal places, and a ref
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '10', decimals: 0, ref, onInputChange});
        await waitForBatchedUpdatesWithAct();

        expect(ref.current?.getNumber()).toBe('10');

        // When updateNumber is called imperatively with a value that is invalid for decimals: 0
        act(() => {
            ref.current?.updateNumber('1.5');
        });
        await waitForBatchedUpdatesWithAct();

        // Then the value is stored without validation or notifying onInputChange, matching NumberWithSymbolForm
        expect(ref.current?.getNumber()).toBe('1.5');
        expect(onInputChange).not.toHaveBeenCalled();
        expect(screen.getByDisplayValue('1.5')).toBeOnTheScreen();

        // And the caret moves to the end of the new value
        expect(screen.getByTestId(INPUT_TEST_ID).props.selection).toEqual({start: 3, end: 3});
    });

    it('forwards onSubmitEditing and onKeyPress from the primitive props', async () => {
        const inputOnSubmitEditing = jest.fn();
        const inputOnKeyPress = jest.fn();

        // Given an AmountFormField.Input with submit and key-press callbacks on the primitive
        renderAmountFormFieldInput({testID: INPUT_TEST_ID, onSubmitEditing: inputOnSubmitEditing, onKeyPress: inputOnKeyPress}, {value: '10'});
        await waitForBatchedUpdatesWithAct();

        // When the user submits and presses a key
        fireEvent(screen.getByTestId(INPUT_TEST_ID), 'submitEditing', {nativeEvent: {text: '10'}});
        fireEvent(screen.getByTestId(INPUT_TEST_ID), 'keyPress', {nativeEvent: {key: '5'}});
        await waitForBatchedUpdatesWithAct();

        // Then both primitive callbacks are invoked
        expect(inputOnSubmitEditing).toHaveBeenCalledTimes(1);
        expect(inputOnKeyPress).toHaveBeenCalledTimes(1);
    });

    it('uses submit behavior by default', async () => {
        // Given an AmountFormField.Input
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '10'});
        await waitForBatchedUpdatesWithAct();

        // Then Enter submits without blurring
        expect(screen.getByTestId(INPUT_TEST_ID).props.submitBehavior).toBe('submit');
    });

    it('uses the submit behavior its caller passes', async () => {
        // Given an AmountFormField.Input on a page with no form to submit, which passes blurAndSubmit
        renderAmountFormFieldInput({testID: INPUT_TEST_ID, submitBehavior: 'blurAndSubmit'}, {value: '10'});
        await waitForBatchedUpdatesWithAct();

        // Then the keyboard's Done key blurs the input, which closes the keyboard
        expect(screen.getByTestId(INPUT_TEST_ID).props.submitBehavior).toBe('blurAndSubmit');
    });

    it('keeps a disabled input locked when no readOnly is passed', async () => {
        // Given a disabled AmountFormField.Input whose caller does not pass readOnly, since BaseTextInput reads readOnly over disabled
        // When it renders
        renderAmountFormFieldInput({testID: INPUT_TEST_ID, disabled: true}, {value: '10'});
        await waitForBatchedUpdatesWithAct();

        // Then the native input stays read-only, so forwarding readOnly does not unlock disabled inputs
        expect(screen.getByTestId(INPUT_TEST_ID).props.readOnly).toBe(true);
    });

    it('makes an enabled input read-only when its caller passes readOnly', async () => {
        // Given an enabled AmountFormField.Input that a covering prompt makes read-only
        // When it renders
        renderAmountFormFieldInput({testID: INPUT_TEST_ID, readOnly: true}, {value: '10'});
        await waitForBatchedUpdatesWithAct();

        // Then the native input does not take typing
        expect(screen.getByTestId(INPUT_TEST_ID).props.readOnly).toBe(true);
    });

    it('labels the input for Sentry with its own label', async () => {
        // Given an AmountFormField.Input
        // When it renders
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '10'});
        await waitForBatchedUpdatesWithAct();

        // Then it uses the AmountFormField Sentry label, not the generic text input one
        expect(screen.UNSAFE_getByType(TextInput).props.sentryLabel).toBe(CONST.SENTRY_LABEL.AMOUNT_FORM_FIELD.INPUT);
    });

    it('collapses the selection onto its end when clearSelection is called', async () => {
        const ref = React.createRef<AmountFormFieldRef>();

        // Given an AmountFormField.Input with a range selection
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '1234', decimals: 2, ref});
        await waitForBatchedUpdatesWithAct();

        fireEvent(screen.getByTestId(INPUT_TEST_ID), 'selectionChange', {
            nativeEvent: {selection: {start: 1, end: 3}},
        });
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId(INPUT_TEST_ID).props.selection).toEqual({start: 1, end: 3});

        // When clearSelection is called imperatively
        act(() => {
            ref.current?.clearSelection();
        });
        await waitForBatchedUpdatesWithAct();

        // Then the selection collapses onto its end
        expect(screen.getByTestId(INPUT_TEST_ID).props.selection).toEqual({start: 3, end: 3});
    });

    it('preserves a negative decimal that already has a leading zero', async () => {
        const onInputChange = jest.fn();

        // Given an empty field that accepts negative decimals
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {decimals: 2, allowNegative: true, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When the user types a negative decimal with its leading zero
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '-0.5');
        await waitForBatchedUpdatesWithAct();

        // Then the value is kept as typed, because it is already canonical
        expect(onInputChange).toHaveBeenLastCalledWith('-0.5');
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('-0.5');
    });

    // Quirk locked in on purpose: `addLeadingZero('-.', true)` prepends `-0` to the whole string (`-0-.`) instead of
    // inserting the zero after the sign, so a negative value starting with the separator fails validation.
    it.each([
        ['-.', true],
        ['-.5', true],
    ])('rejects %s when allowNegative is %s', async (typedText, allowNegative) => {
        const onInputChange = jest.fn();

        // Given an empty field that accepts two decimal places
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {decimals: 2, allowNegative, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When the user types a negative value that starts with the decimal separator
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), typedText);
        await waitForBatchedUpdatesWithAct();

        // Then the edit is rejected and the field stays empty
        expect(onInputChange).not.toHaveBeenCalled();
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('');
    });

    it('does not count the minus sign toward maxLength', async () => {
        const onInputChange = jest.fn();

        // Given a negative-capable field limited to two integer digits and displaying "12"
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '12', decimals: 2, maxLength: 2, allowNegative: true, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When the user makes the value negative
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '-12');
        await waitForBatchedUpdatesWithAct();

        // Then the edit is committed, because the sign is not a digit
        expect(onInputChange).toHaveBeenLastCalledWith('-12');
    });

    it('keeps the sign when stripping decimals from a negative value', async () => {
        const onInputChange = jest.fn();

        // Given a negative-capable field displaying "-1.5"
        const {rerender} = renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '-1.5', decimals: 2, allowNegative: true, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When the accepted number of decimals drops to zero
        rerender(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <AmountFormField
                    value="-1.5"
                    decimals={0}
                    allowNegative
                    onInputChange={onInputChange}
                >
                    <AmountFormField.Input testID={INPUT_TEST_ID} />
                </AmountFormField>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then only the decimals are removed and the amount stays negative
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('-1');
        expect(onInputChange).toHaveBeenLastCalledWith('-1');
    });

    // Quirk locked in on purpose: `stripDecimalsFromAmount` drops every decimal instead of truncating to the new precision.
    it('strips every decimal when the accepted decimals drop to a non-zero precision', async () => {
        const onInputChange = jest.fn();

        // Given a field displaying "1.55" with two accepted decimal places
        const {rerender} = renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '1.55', decimals: 2, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When the accepted number of decimals drops to one
        rerender(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <AmountFormField
                    value="1.55"
                    decimals={1}
                    onInputChange={onInputChange}
                >
                    <AmountFormField.Input testID={INPUT_TEST_ID} />
                </AmountFormField>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the whole fraction is removed rather than only the extra digit
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('1');
        expect(onInputChange).toHaveBeenLastCalledWith('1');
    });

    it('places the caret after the sign when toggling an empty value, so the next digit becomes a negative amount', async () => {
        const onInputChange = jest.fn();

        // Given an empty negative-capable field
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {decimals: 2, allowNegative: true, onInputChange}, <ToggleSignButton />);
        await waitForBatchedUpdatesWithAct();
        const input = screen.getByTestId(INPUT_TEST_ID);

        // When the sign is toggled
        fireEvent.press(screen.getByTestId('toggle-sign-button'));
        await waitForBatchedUpdatesWithAct();

        // Then a lone minus is reported and the caret sits after it
        expect(onInputChange).toHaveBeenLastCalledWith('-');
        expect(input.props.selection).toEqual({start: 1, end: 1});

        // When a digit is typed at the caret
        fireEvent.changeText(input, '-5');
        await waitForBatchedUpdatesWithAct();

        // Then the digit joins the negative value
        expect(onInputChange).toHaveBeenLastCalledWith('-5');
        expect(input).toHaveDisplayValue('-5');
    });

    it('keeps the caret after the digits when toggling a non-empty value, so further typing appends', async () => {
        const onInputChange = jest.fn();

        // Given a negative-capable field displaying "5" with the caret at the end
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '5', decimals: 2, allowNegative: true, onInputChange}, <ToggleSignButton />);
        await waitForBatchedUpdatesWithAct();
        const input = screen.getByTestId(INPUT_TEST_ID);

        // When the sign is toggled
        fireEvent.press(screen.getByTestId('toggle-sign-button'));
        await waitForBatchedUpdatesWithAct();

        // Then the caret shifts by the added sign and stays after the digits
        expect(onInputChange).toHaveBeenLastCalledWith('-5');
        expect(input.props.selection).toEqual({start: 2, end: 2});

        // When another digit is typed at the caret
        fireEvent.changeText(input, '-50');
        await waitForBatchedUpdatesWithAct();

        // Then it is appended to the negative value
        expect(onInputChange).toHaveBeenLastCalledWith('-50');
        expect(input).toHaveDisplayValue('-50');
    });

    it('moves the caret back by one when the sign is removed', async () => {
        const onInputChange = jest.fn();

        // Given a negative-capable field displaying "-5" with the caret at the end
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '-5', decimals: 2, allowNegative: true, onInputChange}, <ToggleSignButton />);
        await waitForBatchedUpdatesWithAct();

        // When the sign is toggled off
        fireEvent.press(screen.getByTestId('toggle-sign-button'));
        await waitForBatchedUpdatesWithAct();

        // Then the caret follows the shorter text and stays after the digit
        expect(onInputChange).toHaveBeenLastCalledWith('5');
        expect(screen.getByTestId(INPUT_TEST_ID).props.selection).toEqual({start: 1, end: 1});
    });

    it('renders trailing children in composition order without touching the value', async () => {
        const onCurrencyPress = jest.fn();

        // Given an AmountFormField.Input composed with an accessory and a currency picker
        renderAmountFormFieldInput(
            {
                testID: INPUT_TEST_ID,
                children: (
                    <>
                        <PressableWithoutFeedback
                            accessibilityLabel="custom accessory"
                            role="button"
                            onPress={() => {}}
                            sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                        />
                        <AmountFormField.CurrencyPickerButton
                            currency="EUR"
                            accessibilityLabel="pick currency"
                            onPress={onCurrencyPress}
                        />
                    </>
                ),
            },
            {value: '5'},
        );
        await waitForBatchedUpdatesWithAct();

        // Then accessories render in composition order next to the value
        const buttons = screen.getAllByRole('button');
        const customAccessoryIndex = buttons.indexOf(screen.getByLabelText('custom accessory'));
        expect(customAccessoryIndex).toBeGreaterThanOrEqual(0);
        expect(customAccessoryIndex).toBeLessThan(buttons.indexOf(screen.getByLabelText('pick currency')));
        expect(screen.getByText('EUR')).toBeOnTheScreen();
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('5');

        // When the currency picker is pressed
        fireEvent.press(screen.getByLabelText('pick currency'));

        // Then its own handler runs and the value is left untouched
        expect(onCurrencyPress).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('5');
    });

    it('lets trailing children read the root context from inside the text input', async () => {
        const onInputChange = jest.fn();

        // Given a negative-capable field whose sign toggle is composed inside the input, where BaseTextInput renders it
        renderAmountFormFieldInput({testID: INPUT_TEST_ID, children: <ToggleSignButton />}, {value: '5', decimals: 2, allowNegative: true, onInputChange});
        await waitForBatchedUpdatesWithAct();

        // When the toggle is pressed
        fireEvent.press(screen.getByTestId('toggle-sign-button'));
        await waitForBatchedUpdatesWithAct();

        // Then the root receives the flipped value, so the child reached the AmountFormField actions through the input
        expect(onInputChange).toHaveBeenLastCalledWith('-5');
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('-5');
    });

    it('moves the caret after a digit inserted in the middle of the value', async () => {
        // Given a field displaying "1234" with the caret after "12"
        renderAmountFormFieldInput({testID: INPUT_TEST_ID}, {value: '1234', decimals: 2});
        await waitForBatchedUpdatesWithAct();
        const input = screen.getByTestId(INPUT_TEST_ID);
        fireEvent(input, 'selectionChange', {nativeEvent: {selection: {start: 2, end: 2}}});
        await waitForBatchedUpdatesWithAct();

        // When a digit is typed at the caret
        fireEvent.changeText(input, '12934');
        await waitForBatchedUpdatesWithAct();

        // Then the caret follows the inserted digit instead of jumping to the end
        expect(input.props.selection).toEqual({start: 3, end: 3});
    });
});
