import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import ConfirmationFieldsProvider from '@components/MoneyRequestConfirmationFields/Provider';
import AmountField from '@components/MoneyRequestConfirmationList/sections/AmountField';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useOnyx from '@hooks/useOnyx';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

// The amount goes to a real draft and comes back from it, because the field loses the sign on that round trip.
jest.mock('@pages/iou/request/step/IOURequestStepCurrencyModal', () => () => null);
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: () => true,
    useNavigation: () => ({navigate: jest.fn(), addListener: () => () => {}}),
}));
jest.mock('@libs/Navigation/navigationRef', () => ({getCurrentRoute: () => undefined}));

const FIRST_TRANSACTION_ID = '1';
const SECOND_TRANSACTION_ID = '2';
const onUnsavedAmountInputChange = jest.fn();

function DraftAmountField({transactionID}: {transactionID: string}) {
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`);

    return (
        <ConfirmationFieldsProvider
            transactionID={transactionID}
            reportID="3"
            action={CONST.IOU.ACTION.CREATE}
            iouType={CONST.IOU.TYPE.SUBMIT}
            onUnsavedAmountInputChange={onUnsavedAmountInputChange}
        >
            <AmountField
                amount={transaction?.amount ?? 0}
                formattedAmount=""
                iouCurrencyCode={CONST.CURRENCY.USD}
                isDistanceRequest={false}
                shouldShowTimeRequestFields={false}
                shouldDisplayFieldError={false}
                policy={undefined}
            />
        </ConfirmationFieldsProvider>
    );
}

function getTree(transactionID: string) {
    return (
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <DraftAmountField transactionID={transactionID} />
        </ComposeProviders>
    );
}

async function renderFocusedField() {
    const view = render(getTree(FIRST_TRANSACTION_ID));
    await waitForBatchedUpdatesWithAct();
    fireEvent(screen.getByLabelText('Amount'), 'focus');
    return view;
}

/** Types the text and waits until the draft holds it and the field has rendered it back */
async function typeAmount(text: string) {
    fireEvent.changeText(screen.getByLabelText('Amount'), text);
    await waitForBatchedUpdatesWithAct();
}

/** Types the text after what the field shows, so a lost sign is lost here too */
async function appendToAmount(text: string) {
    await typeAmount(`${String(screen.getByLabelText('Amount').props.value)}${text}`);
}

describe('AmountField with a sign the draft does not keep', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        onUnsavedAmountInputChange.mockClear();
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.DEFAULT);
        for (const transactionID of [FIRST_TRANSACTION_ID, SECOND_TRANSACTION_ID]) {
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`,
                createMock<Transaction>({transactionID, amount: 0, currency: CONST.CURRENCY.USD, iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL, comment: {}}),
            );
        }
        await waitForBatchedUpdatesWithAct();
    });

    it('keeps the sign after the user deletes the digits of a negative amount', async () => {
        // Given a manual expense where the user typed a negative amount
        await renderFocusedField();
        await typeAmount('-5');

        // When the user deletes the digits
        await typeAmount('-');

        // Then the sign stays as it does when it's typed into an empty field, and it counts as input the user could lose
        expect(screen.getByLabelText('Amount')).toHaveDisplayValue('-');
        expect(onUnsavedAmountInputChange).toHaveBeenLastCalledWith(true);
    });

    it('keeps the digits the user types after the sign that was left', async () => {
        // Given a manual expense where the user deleted the digits of a negative amount
        await renderFocusedField();
        await typeAmount('-5');
        await typeAmount('-');

        // When the user types another digit after what the field shows
        await appendToAmount('7');

        // Then the new amount is negative and stays, because the draft is still empty when the field renders the digit
        expect(screen.getByLabelText('Amount')).toHaveDisplayValue('-7');
        expect(onUnsavedAmountInputChange).toHaveBeenLastCalledWith(false);
    });

    it('keeps a decimal the user types after the sign that was left', async () => {
        // Given a manual expense where the user deleted the digits of a negative amount
        await renderFocusedField();
        await typeAmount('-5');
        await typeAmount('-');

        // When the user types an amount below one without the zero
        await appendToAmount('.');
        await appendToAmount('5');

        // Then the separator isn't dropped, because "-5" would be ten times the amount
        expect(screen.getByLabelText('Amount')).toHaveDisplayValue('-0.5');
    });

    it('empties the field when the user deletes the sign too', async () => {
        // Given a manual expense where only the sign of a negative amount is left
        await renderFocusedField();
        await typeAmount('-5');
        await typeAmount('-');
        expect(screen.getByLabelText('Amount')).toHaveDisplayValue('-');

        // When the user deletes the sign
        await typeAmount('');

        // Then the field is empty and there is nothing left to lose
        expect(screen.getByLabelText('Amount')).toHaveDisplayValue('');
        expect(onUnsavedAmountInputChange).toHaveBeenLastCalledWith(false);
    });

    it('keeps the sign when the user leaves the field before the draft is cleared', async () => {
        // Given a manual expense where the user typed a negative amount
        await renderFocusedField();
        await typeAmount('-5');

        // When the user deletes the digits and leaves the field before the cleared draft comes back
        fireEvent.changeText(screen.getByLabelText('Amount'), '-');
        fireEvent(screen.getByLabelText('Amount'), 'blur');
        await waitForBatchedUpdatesWithAct();

        // Then the sign stays, so the discard prompt doesn't ask about an empty field
        expect(screen.getByLabelText('Amount')).toHaveDisplayValue('-');
        expect(onUnsavedAmountInputChange).toHaveBeenLastCalledWith(true);
    });

    it('drops the sign when the user picks a person, who can only get a positive amount', async () => {
        // Given a manual expense where only the sign of a negative amount is left
        await renderFocusedField();
        await typeAmount('-5');
        await typeAmount('-');
        expect(screen.getByLabelText('Amount')).toHaveDisplayValue('-');

        // When the user picks a person as the recipient
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${FIRST_TRANSACTION_ID}`, {participants: [{accountID: 2, selected: true}]});
        await waitForBatchedUpdatesWithAct();

        // Then the sign is gone with nothing left to lose, and the field takes digits again
        expect(screen.getByLabelText('Amount')).toHaveDisplayValue('');
        expect(onUnsavedAmountInputChange).toHaveBeenLastCalledWith(false);
        await appendToAmount('5');
        expect(screen.getByLabelText('Amount')).toHaveDisplayValue('5');
    });

    it('does not carry the sign over to another expense', async () => {
        // Given an expense where only the sign of a negative amount is left
        const {rerender} = await renderFocusedField();
        await typeAmount('-5');
        await typeAmount('-');
        expect(screen.getByLabelText('Amount')).toHaveDisplayValue('-');

        // When the form moves on to an expense without an amount
        rerender(getTree(SECOND_TRANSACTION_ID));
        await waitForBatchedUpdatesWithAct();

        // Then its field starts empty
        expect(screen.getByLabelText('Amount')).toHaveDisplayValue('');
    });
});
