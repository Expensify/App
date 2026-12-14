import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import ConfirmationFieldsProvider from '@components/MoneyRequestConfirmationFields/Provider';
import AmountField from '@components/MoneyRequestConfirmationList/sections/AmountField';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {setMoneyRequestAmount} from '@libs/actions/IOU/MoneyRequest';

import type IOURequestStepCurrencyModal from '@pages/iou/request/step/IOURequestStepCurrencyModal';

import CONST from '@src/CONST';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';

import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

let mockIsPickerVisible = false;
// The real AmountField composes the real AmountFormField and its buttons, so only the page-level collaborators are mocked.
jest.mock('@pages/iou/request/step/IOURequestStepCurrencyModal', () => (props: React.ComponentProps<typeof IOURequestStepCurrencyModal>) => {
    mockIsPickerVisible = props.isPickerVisible;
    return null;
});
jest.mock('@components/MoneyRequestConfirmationList/sections/useTransactionSelector', () => () => ({
    transactionID: '1',
    amount: 1000,
    currency: 'USD',
    isAmountMissing: false,
    isAmountSet: true,
}));
jest.mock('@hooks/useOnyx', () => () => [undefined, {status: 'loaded'}]);
jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string) => key,
    preferredLocale: 'en',
    fromLocaleDigit: (digit: string) => digit,
    toLocaleDigit: (digit: string) => digit,
}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({getCurrencyDecimals: () => 2, getCurrencySymbol: () => '$'})}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: () => true,
    useNavigation: () => ({navigate: jest.fn(), addListener: () => () => {}}),
}));
jest.mock('@libs/Navigation/navigationRef', () => ({getCurrentRoute: () => undefined}));
// AmountFormFieldSignFlipButton reads this into a module-level const, so it has to be true when the module is first imported.
jest.mock('@libs/DeviceCapabilities', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/DeviceCapabilities'),
    canUseTouchScreen: () => true,
}));
jest.mock('@libs/actions/IOU/MoneyRequest', () => ({
    setMoneyRequestAmount: jest.fn(),
    setMoneyRequestCurrency: jest.fn(),
    setDraftHasUserEdits: jest.fn(),
    clearMoneyRequestAmount: jest.fn(),
}));
jest.mock('@userActions/IOU/Split', () => ({setDraftSplitTransaction: jest.fn(), setSplitShares: jest.fn(), resetSplitShares: jest.fn()}));

const amountFieldProps: React.ComponentProps<typeof AmountField> = {
    amount: 1000,
    formattedAmount: '$10.00',
    iouCurrencyCode: CONST.CURRENCY.USD,
    isDistanceRequest: false,
    shouldShowTimeRequestFields: false,
    shouldDisplayFieldError: false,
    fieldError: undefined,
    policy: undefined,
};

function renderAmountField(iouType: React.ComponentProps<typeof ConfirmationFieldsProvider>['iouType']) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider]}>
            <ConfirmationFieldsProvider
                transactionID="1"
                reportID="2"
                action={CONST.IOU.ACTION.CREATE}
                iouType={iouType}
            >
                <AmountField {...amountFieldProps} />
            </ConfirmationFieldsProvider>
        </ComposeProviders>,
    );
}

describe('AmountField composed with the real AmountFormField', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsPickerVisible = false;
    });

    it('renders the amount input with its label, currency symbol and blurAndSubmit behavior', async () => {
        // Given an expense draft in USD, which the field has to show as an inline text input
        // When the field renders through the real AmountFormField
        renderAmountField(CONST.IOU.TYPE.SUBMIT);
        await waitForBatchedUpdatesWithAct();

        // Then the input has the Amount label and the $ prefix, and blurs on Enter
        const input = screen.getByLabelText('iou.amount');
        expect(input).toBeOnTheScreen();
        expect(input.props.submitBehavior).toBe('blurAndSubmit');
        expect(screen.getByText('$')).toBeOnTheScreen();
        expect(input.props.value).toBe('10.00');
    });

    it('negates the amount with the Flip button and restores it on a second press', async () => {
        // Given an expense that supports negative amounts (first-time submit with no report or recipient) on a touch device
        renderAmountField(CONST.IOU.TYPE.SUBMIT);
        await waitForBatchedUpdatesWithAct();

        // When the user presses Flip
        fireEvent.press(screen.getByLabelText('iou.flip, iou.amount'));

        // Then the negated backend amount is saved to the draft
        expect(setMoneyRequestAmount).toHaveBeenLastCalledWith('1', -1000, 'USD');

        // When the user presses Flip again
        fireEvent.press(screen.getByLabelText('iou.flip, iou.amount'));

        // Then the original positive amount is saved again
        expect(setMoneyRequestAmount).toHaveBeenLastCalledWith('1', 1000, 'USD');
    });

    it('opens the currency picker from the currency button', async () => {
        // Given the field rendered with its currency button and the picker closed
        renderAmountField(CONST.IOU.TYPE.SUBMIT);
        await waitForBatchedUpdatesWithAct();
        expect(mockIsPickerVisible).toBe(false);

        // When the user presses the currency button
        fireEvent.press(screen.getByLabelText('common.selectCurrency, USD'));

        // Then the field asks the currency modal to show its picker
        expect(mockIsPickerVisible).toBe(true);
    });

    it('hides the Flip button but keeps the currency button when negatives are not allowed', async () => {
        // Given a split, which never supports negative amounts
        // When the field renders
        renderAmountField(CONST.IOU.TYPE.SPLIT);
        await waitForBatchedUpdatesWithAct();

        // Then there is nothing to flip, but the currency can still be changed
        expect(screen.queryByLabelText('iou.flip, iou.amount')).not.toBeOnTheScreen();
        expect(screen.getByLabelText('common.selectCurrency, USD')).toBeOnTheScreen();
    });
});
