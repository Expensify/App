import {fireEvent, render, screen} from '@testing-library/react-native';

import {CurrencyListActionsContext} from '@components/CurrencyListContextProvider';
import {defaultCurrencyListActionsContextValue} from '@components/CurrencyListContextProvider/default';

import Navigation from '@libs/Navigation/Navigation';

import MoneyRequestAmountForm from '@pages/iou/MoneyRequestAmountForm';

import CONST from '@src/CONST';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';

jest.mock('@hooks/useLocalize', () => () => ({
    fromLocaleDigit: (digit: string) => digit,
    toLocaleDigit: (digit: string) => digit,
    numberFormat: (num: number) => String(num),
    translate: (key: string) => key,
    preferredLocale: 'en',
}));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: jest.fn(() => true),
    useNavigation: jest.fn(() => ({
        navigate: jest.fn(),
        addListener: jest.fn(() => jest.fn()),
    })),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    getActiveRouteWithoutParams: jest.fn(() => '/amount'),
}));

jest.mock('@src/hooks/useResponsiveLayout');

const INPUT_TEST_ID = 'moneyRequestAmountInput';
const MINUS_SIGN = '-';
const CURRENCY_WITHOUT_DECIMALS = 'JPY';

const currencyListActions = {
    ...defaultCurrencyListActionsContextValue,
    getCurrencyDecimals: (currency: string | undefined) => (currency === CURRENCY_WITHOUT_DECIMALS ? 0 : CONST.DEFAULT_CURRENCY_DECIMALS),
};

type MoneyRequestAmountFormProps = React.ComponentProps<typeof MoneyRequestAmountForm>;

/** Types a minus in front of the displayed magnitude, which toggles the sign of the amount. */
function typeMinusAtStart(displayedMagnitude: string) {
    const input = screen.getByTestId(INPUT_TEST_ID);
    fireEvent(input, 'selectionChange', {nativeEvent: {selection: {start: 0, end: 0}}});
    fireEvent.changeText(input, `-${displayedMagnitude}`);
}

describe('MoneyRequestAmountForm', () => {
    const onSubmitButtonPress = jest.fn();
    const onAmountChange = jest.fn();
    const onSignDirtyChange = jest.fn();
    const onCurrencyButtonPress = jest.fn();

    const buildForm = (props: Partial<MoneyRequestAmountFormProps> = {}) => (
        <CurrencyListActionsContext.Provider value={currencyListActions}>
            <MoneyRequestAmountForm
                currency={CONST.CURRENCY.USD}
                onSubmitButtonPress={onSubmitButtonPress}
                onAmountChange={onAmountChange}
                onSignDirtyChange={onSignDirtyChange}
                {...props}
            />
        </CurrencyListActionsContext.Provider>
    );

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('shows a negative amount as a detached sign and a magnitude', () => {
        // Given a negative committed amount that the user may flip
        // When the form is rendered
        render(buildForm({amount: -1234, allowFlippingAmount: true}));

        // Then the sign is rendered outside the input, which only holds the magnitude
        expect(screen.getByText(MINUS_SIGN)).toBeOnTheScreen();
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('12.34');
    });

    it('keeps a manual sign flip when the amount loads asynchronously', () => {
        // Given a positive amount the user flipped to negative
        const {rerender} = render(buildForm({amount: 1000, allowFlippingAmount: true}));
        typeMinusAtStart('10.00');
        expect(onSignDirtyChange).toHaveBeenLastCalledWith(true);

        // When a new committed amount arrives, as it does when the transaction finishes loading
        rerender(buildForm({amount: 2000, allowFlippingAmount: true}));

        // Then the new amount is shown with the sign the user picked
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('20.00');
        expect(screen.getByText(MINUS_SIGN)).toBeOnTheScreen();
    });

    it('discards a manual sign flip when the tab changes', () => {
        // Given a positive amount the user flipped to negative on the manual tab
        const {rerender} = render(buildForm({amount: 1000, allowFlippingAmount: true, selectedTab: CONST.TAB_REQUEST.MANUAL}));
        typeMinusAtStart('10.00');

        // When the user switches to another tab
        rerender(buildForm({amount: 1000, allowFlippingAmount: true, selectedTab: CONST.TAB_REQUEST.SCAN}));

        // Then the form starts over from the committed amount and its sign
        expect(screen.queryByText(MINUS_SIGN)).not.toBeOnTheScreen();
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('10.00');
    });

    it('keeps the typed amount when the committed amount changes and the user input must be kept', () => {
        // Given an amount the user retyped on a form that keeps the user input
        const {rerender} = render(buildForm({amount: 1000, shouldKeepUserInput: true}));
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '7');

        // When a new committed amount arrives
        rerender(buildForm({amount: 2000, shouldKeepUserInput: true}));

        // Then the typed amount is not overwritten
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('7');
    });

    it('keeps the typed amount when the committed amount becomes zero and the user input must be kept', () => {
        // Given an amount the user retyped on a form that keeps the user input
        const {rerender} = render(buildForm({amount: 1000, shouldKeepUserInput: true}));
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '7');

        // When the committed amount becomes zero, which the form represents as an empty value
        rerender(buildForm({amount: 0, shouldKeepUserInput: true}));

        // Then the typed amount stays, because clearing it would lose the edit without reporting a change to the page
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('7');
    });

    it('clears the input when the committed amount becomes zero and the user input does not have to be kept', () => {
        // Given an amount the user retyped on a form that follows the committed amount
        const {rerender} = render(buildForm({amount: 1000}));
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '7');

        // When the committed amount becomes zero
        rerender(buildForm({amount: 0}));

        // Then the input is empty, because the form still resets to the committed amount
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('');
    });

    it('reports an empty amount when the sign is flipped on an empty input', () => {
        // Given an empty form that allows flipping
        render(buildForm({allowFlippingAmount: true}));

        // When the user flips the sign before typing any digit
        typeMinusAtStart('');

        // Then the bare sign is not reported as an amount
        expect(onAmountChange).toHaveBeenLastCalledWith('');
    });

    it('submits the signed amount after validating its magnitude', () => {
        // Given a negative amount, which the business rules would reject if they saw the sign
        render(buildForm({amount: -1000, allowFlippingAmount: true}));

        // When the user submits it
        fireEvent.press(screen.getByTestId('next-button'));

        // Then the signed amount is submitted
        expect(Navigation.getActiveRouteWithoutParams).toHaveBeenCalled();
        expect(onSubmitButtonPress).toHaveBeenCalledWith({amount: '-10.00', currency: CONST.CURRENCY.USD, paymentMethod: undefined});
    });

    it('shows an error and does not submit an empty amount', () => {
        // Given an empty form
        render(buildForm());

        // When the user submits it
        fireEvent.press(screen.getByTestId('next-button'));

        // Then the submit is blocked with an error
        expect(onSubmitButtonPress).not.toHaveBeenCalled();
        expect(screen.getByText('iou.error.invalidAmount')).toBeOnTheScreen();
    });

    it('clears the error when the user types an amount', () => {
        // Given an empty form that shows an error after a submit
        render(buildForm());
        fireEvent.press(screen.getByTestId('next-button'));
        expect(screen.getByText('iou.error.invalidAmount')).toBeOnTheScreen();

        // When the user types an amount
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '5');

        // Then the error is gone, because it described the amount before the edit
        expect(screen.queryByText('iou.error.invalidAmount')).not.toBeOnTheScreen();
    });

    it('clears the error when the tab changes', () => {
        // Given an empty form that shows an error on the manual tab
        const {rerender} = render(buildForm({selectedTab: CONST.TAB_REQUEST.MANUAL}));
        fireEvent.press(screen.getByTestId('next-button'));
        expect(screen.getByText('iou.error.invalidAmount')).toBeOnTheScreen();

        // When the user switches to another tab
        rerender(buildForm({selectedTab: CONST.TAB_REQUEST.SCAN}));

        // Then the error is gone, because the form starts over on a tab switch
        expect(screen.queryByText('iou.error.invalidAmount')).not.toBeOnTheScreen();
    });

    it('keeps the typed amount when only the currency changes', () => {
        // Given a saved amount the user retyped
        const {rerender} = render(buildForm({amount: 1000}));
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '12.34');

        // When the user picks another currency with the same number of decimals
        rerender(buildForm({amount: 1000, currency: CONST.CURRENCY.EUR}));

        // Then the typed amount is not replaced by the saved one, and it is submitted in the new currency
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('12.34');
        fireEvent.press(screen.getByTestId('next-button'));
        expect(onSubmitButtonPress).toHaveBeenCalledWith({amount: '12.34', currency: CONST.CURRENCY.EUR, paymentMethod: undefined});
    });

    it('drops the decimals of the typed amount when the new currency has none', () => {
        // Given a saved amount the user retyped with decimals
        const {rerender} = render(buildForm({amount: 1000}));
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '12.34');

        // When the user picks a currency without decimals
        rerender(buildForm({amount: 1000, currency: CURRENCY_WITHOUT_DECIMALS}));

        // Then only the decimals are dropped, and the page is told about the new amount
        expect(screen.getByTestId(INPUT_TEST_ID)).toHaveDisplayValue('12');
        expect(onAmountChange).toHaveBeenLastCalledWith('12');
    });

    it('does not report a sign change when an asynchronous amount changes sign and the user input is kept', () => {
        // Given a negative amount on a form that keeps the user input, so the editor keeps showing its negative text
        const {rerender} = render(buildForm({amount: -1000, allowFlippingAmount: true, shouldKeepUserInput: true}));

        // When a positive amount arrives and the user then retypes the magnitude without touching the sign
        rerender(buildForm({amount: 2000, allowFlippingAmount: true, shouldKeepUserInput: true}));
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '15.00');

        // Then the sign is not reported as changed, because the user never changed what they see
        expect(onSignDirtyChange).not.toHaveBeenCalledWith(true);
        expect(screen.getByText(MINUS_SIGN)).toBeOnTheScreen();
        expect(onAmountChange).toHaveBeenLastCalledWith('-15.00');
    });

    it('does not report a sign change when the magnitude of a negative amount is retyped', () => {
        // Given a negative amount on a form that keeps the user input
        render(buildForm({amount: -1000, allowFlippingAmount: true, shouldKeepUserInput: true}));

        // When the user types a new magnitude
        fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '7');

        // Then the sign stays the initial one and nothing is reported as a sign change
        expect(onSignDirtyChange).not.toHaveBeenCalled();
        expect(onAmountChange).toHaveBeenLastCalledWith('-7');
    });

    it('removes the sign with Backspace at the start of the input and reports it as a sign change', () => {
        // Given a negative amount the user may flip, with the caret in front of the magnitude
        render(buildForm({amount: -1000, allowFlippingAmount: true}));
        const input = screen.getByTestId(INPUT_TEST_ID);
        fireEvent(input, 'selectionChange', {nativeEvent: {selection: {start: 0, end: 0}}});

        // When the user presses Backspace there
        fireEvent(input, 'keyPress', {nativeEvent: {key: 'Backspace'}});

        // Then the sign is gone and the form reports that it differs from the saved amount
        expect(screen.queryByText(MINUS_SIGN)).not.toBeOnTheScreen();
        expect(onSignDirtyChange).toHaveBeenLastCalledWith(true);
        expect(onAmountChange).toHaveBeenLastCalledWith('10.00');
    });

    describe('tax amount', () => {
        beforeEach(() => {
            jest.mocked(Navigation.getActiveRouteWithoutParams).mockReturnValue('/r/1/taxAmount');
        });

        afterEach(() => {
            // clearAllMocks does not reset implementations, so the route has to be restored explicitly
            jest.mocked(Navigation.getActiveRouteWithoutParams).mockReturnValue('/amount');
        });

        it('accepts zero', () => {
            // Given the tax amount form, where zero is a valid tax
            render(buildForm({taxAmount: 100}));
            fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '0');

            // When the user submits it
            fireEvent.press(screen.getByTestId('next-button'));

            // Then the amount is submitted without an error
            expect(onSubmitButtonPress).toHaveBeenCalledWith({amount: '0', currency: CONST.CURRENCY.USD, paymentMethod: undefined});
            expect(screen.queryByText('iou.error.invalidTaxAmount')).not.toBeOnTheScreen();
        });

        it('rejects an amount greater than the calculated tax', () => {
            // Given a calculated tax of 1.00 and a typed tax of 5
            render(buildForm({taxAmount: 100}));
            fireEvent.changeText(screen.getByTestId(INPUT_TEST_ID), '5');

            // When the user submits it
            fireEvent.press(screen.getByTestId('next-button'));

            // Then the tax error is shown and nothing is submitted
            expect(screen.getByText('iou.error.invalidTaxAmount')).toBeOnTheScreen();
            expect(onSubmitButtonPress).not.toHaveBeenCalled();
        });
    });

    it('renders the currency symbol', () => {
        // Given a form in US dollars
        // When the form is rendered
        render(buildForm());

        // Then the symbol is shown beside the amount, so the user knows the currency even without the currency button
        expect(screen.getByText('$')).toBeOnTheScreen();
    });

    it('opens the currency selection from the currency button', () => {
        // Given a form with the default, pressable currency button
        render(buildForm({onCurrencyButtonPress}));

        // When the user presses the button
        fireEvent.press(screen.getByText(CONST.CURRENCY.USD));

        // Then the page is told to open the currency selection
        expect(onCurrencyButtonPress).toHaveBeenCalledTimes(1);
    });

    it('does not render the currency button when the currency is not pressable', () => {
        // Given a form whose currency cannot be changed
        // When the form is rendered
        render(buildForm({isCurrencyPressable: false, onCurrencyButtonPress}));

        // Then there is no button showing the currency
        expect(screen.queryByText(CONST.CURRENCY.USD)).not.toBeOnTheScreen();
    });
});
