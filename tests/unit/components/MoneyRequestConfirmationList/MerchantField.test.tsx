import {fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import MenuItem from '@components/MenuItem';
import type {OnActiveFieldChange} from '@components/MoneyRequestConfirmationFields/context';
import ConfirmationFieldsProvider from '@components/MoneyRequestConfirmationFields/Provider';
import ExpenseFormLayoutContext, {dropdownRowsExpenseFormLayout} from '@components/MoneyRequestConfirmationList/sections/ExpenseFormLayoutContext';
import MerchantField from '@components/MoneyRequestConfirmationList/sections/MerchantField';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';

import useThemeStyles from '@hooks/useThemeStyles';

import {setDraftSplitTransaction} from '@userActions/IOU/Split';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomTransaction from '../../../utils/collections/transaction';
import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

let mockMerchantState = {merchant: '', isMerchantSet: false, hasReceipt: false};
jest.mock('@components/MoneyRequestConfirmationList/sections/useTransactionSelector', () => () => mockMerchantState);
jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({getCurrencyDecimals: () => 2, getCurrencySymbol: () => '$'})}));
jest.mock('@libs/actions/IOU/MoneyRequest', () => ({clearMoneyRequestMerchant: jest.fn(), setMoneyRequestMerchant: jest.fn()}));
jest.mock('@userActions/IOU/Split', () => ({setDraftSplitTransaction: jest.fn()}));

function renderMerchantField(props: Partial<React.ComponentProps<typeof MerchantField>> = {}) {
    return render(
        <ConfirmationFieldsProvider
            transactionID="1"
            reportID="2"
            action={CONST.IOU.ACTION.CREATE}
            iouType={CONST.IOU.TYPE.SUBMIT}
            isReadOnly
        >
            <ExpenseFormLayoutContext.Provider value={dropdownRowsExpenseFormLayout}>
                <MerchantField
                    isMerchantRequired
                    shouldDisplayFieldError={false}
                    fieldError={undefined}
                    {...props}
                />
            </ExpenseFormLayoutContext.Provider>
        </ConfirmationFieldsProvider>,
    );
}

describe('MerchantField read-only dropdown row', () => {
    beforeEach(() => {
        mockMerchantState = {merchant: '', isMerchantSet: false, hasReceipt: false};
    });

    it('keeps a populated merchant non-interactive and hides Required', () => {
        // Given a locked expense whose merchant has already been supplied
        mockMerchantState = {merchant: 'Cafe', isMerchantSet: true, hasReceipt: false};
        const {result} = renderHook(() => useThemeStyles());

        // When the bordered confirmation form displays the merchant
        renderMerchantField();

        // Then it shows the value without offering a button or asking for an already filled field
        expect(screen.getByText('Cafe')).toBeOnTheScreen();
        expect(screen.UNSAFE_getByType(MenuItem.Root).props.style).toEqual(
            expect.arrayContaining([expect.objectContaining({borderWidth: result.current.moneyRequestFieldRow.borderWidth}), result.current.moneyRequestFieldRowDisabled]),
        );
        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.queryByText('common.required')).toBeNull();
    });

    it('shows Required for an empty required merchant', () => {
        // Given a locked expense that still needs its merchant
        // When the bordered confirmation form displays the empty merchant
        renderMerchantField();

        // Then the field preserves its required hint without offering an edit control
        expect(screen.getByText('common.required')).toBeOnTheScreen();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('does not show Required for an optional merchant', () => {
        // Given a locked expense whose merchant is optional
        // When the bordered confirmation form displays the empty merchant
        renderMerchantField({isMerchantRequired: false});

        // Then it does not ask for a value that is not required
        expect(screen.queryByText('common.required')).toBeNull();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it.each([
        {fieldError: undefined, shouldDisplayFieldError: true, expectedError: 'common.error.fieldRequired'},
        {fieldError: 'iou.error.invalidMerchant' as const, shouldDisplayFieldError: false, expectedError: 'iou.error.invalidMerchant'},
    ])('shows $expectedError on the locked merchant row', ({fieldError, shouldDisplayFieldError, expectedError}) => {
        // Given a merchant validation failure that must remain visible even when the field is locked
        // When the bordered confirmation form displays that failure
        renderMerchantField({fieldError, shouldDisplayFieldError});

        // Then the actual validation message is preserved and the row still has no edit control
        expect(screen.getByText(expectedError)).toBeOnTheScreen();
        expect(screen.queryByRole('button')).toBeNull();
    });
});

describe('MerchantField on an edited split', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
    });

    function renderEditedSplitMerchantField() {
        return render(
            <ConfirmationFieldsProvider
                transactionID="1"
                reportID="2"
                action={CONST.IOU.ACTION.CREATE}
                iouType={CONST.IOU.TYPE.SPLIT}
                isEditingSplitBill
            >
                <MerchantField
                    isMerchantRequired
                    shouldDisplayFieldError={false}
                    fieldError={undefined}
                />
            </ConfirmationFieldsProvider>,
        );
    }

    it('records that the merchant was typed, so a placeholder the user typed can be told apart from one the split was seeded with', async () => {
        // Given an editable split showing its merchant input
        renderEditedSplitMerchantField();

        // When the user types a merchant
        fireEvent.changeText(screen.getByLabelText('common.merchant'), 'Hilton');
        await waitForBatchedUpdatesWithAct();

        // Then the split draft gets the merchant together with the flag that it was typed
        expect(setDraftSplitTransaction).toHaveBeenCalledWith(expect.any(Function), '1', undefined, {merchant: 'Hilton', isMerchantSet: true}, expect.any(Function), expect.any(Function));
    });

    it('starts the merchant write from the split draft when one exists, so earlier split edits are not lost', async () => {
        // Given a split draft with earlier edits and a different saved transaction under the same ID
        const splitDraft = {...createRandomTransaction(1), transactionID: '1', merchant: 'Draft merchant'};
        const savedTransaction = {...createRandomTransaction(2), transactionID: '1', merchant: 'Saved merchant'};
        const splitDraftKey = `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}1` as const;
        const savedTransactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}1` as const;
        await Onyx.multiSet({
            [splitDraftKey]: splitDraft,
            [savedTransactionKey]: savedTransaction,
        });
        renderEditedSplitMerchantField();

        // When the user types a merchant
        fireEvent.changeText(screen.getByLabelText('common.merchant'), 'Hilton');
        await waitForBatchedUpdatesWithAct();

        // Then the write starts from the split draft instead of the saved transaction, so the draft's earlier edits are kept
        expect(setDraftSplitTransaction).toHaveBeenCalledWith(
            expect.any(Function),
            '1',
            expect.objectContaining({transactionID: '1', merchant: 'Draft merchant', amount: splitDraft.amount}),
            {merchant: 'Hilton', isMerchantSet: true},
            expect.any(Function),
            expect.any(Function),
        );
    });

    it('falls back to the saved transaction as the base of the merchant write when no split draft exists yet', async () => {
        // Given only the saved transaction is stored, because the split draft hasn't been created yet
        const savedTransaction = {...createRandomTransaction(2), transactionID: '1', merchant: 'Saved merchant'};
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, savedTransaction);
        renderEditedSplitMerchantField();

        // When the user types a merchant
        fireEvent.changeText(screen.getByLabelText('common.merchant'), 'Hilton');
        await waitForBatchedUpdatesWithAct();

        // Then the saved transaction is the base, because passing undefined would make setDraftSplitTransaction merge null and wipe the draft
        expect(setDraftSplitTransaction).toHaveBeenCalledWith(
            expect.any(Function),
            '1',
            expect.objectContaining({transactionID: '1', merchant: 'Saved merchant', amount: savedTransaction.amount}),
            {merchant: 'Hilton', isMerchantSet: true},
            expect.any(Function),
            expect.any(Function),
        );
    });
});

describe('MerchantField read-only state', () => {
    it.each([
        {condition: 'the discard prompt covers the form', isDiscardModalVisible: true, didConfirm: false, isReadOnly: true},
        {condition: 'the expense was confirmed', isDiscardModalVisible: false, didConfirm: true, isReadOnly: true},
        {condition: 'the user is entering the merchant', isDiscardModalVisible: false, didConfirm: false, isReadOnly: false},
    ])('makes the merchant input read-only only when it must not take focus: $condition', ({isDiscardModalVisible, didConfirm, isReadOnly}) => {
        // Given the editable merchant input of a new expense, while the discard prompt shows, after the expense was confirmed, or during normal entry
        render(
            <ConfirmationFieldsProvider
                transactionID="1"
                reportID="2"
                action={CONST.IOU.ACTION.CREATE}
                iouType={CONST.IOU.TYPE.SUBMIT}
                isDiscardModalVisible={isDiscardModalVisible}
                didConfirm={didConfirm}
            >
                <MerchantField
                    isMerchantRequired
                    shouldDisplayFieldError={false}
                    fieldError={undefined}
                />
            </ConfirmationFieldsProvider>,
        );

        // When the input renders
        const merchantInput = screen.getByLabelText('common.merchant');

        // Then the prompt keeps it from taking the focus iOS restores after a cancelled back swipe, a confirmed expense can't change, and normal entry stays editable
        expect(merchantInput).toHaveProp('readOnly', isReadOnly);
    });
});

describe('MerchantField active field', () => {
    it('reports the merchant input when the user focuses it, so cancelling the discard prompt can put the cursor back there', () => {
        // Given the editable merchant input of a new expense
        const onActiveFieldChange = jest.fn<void, Parameters<OnActiveFieldChange>>();
        render(
            <ConfirmationFieldsProvider
                transactionID="1"
                reportID="2"
                action={CONST.IOU.ACTION.CREATE}
                iouType={CONST.IOU.TYPE.SUBMIT}
                onActiveFieldChange={onActiveFieldChange}
            >
                <MerchantField
                    isMerchantRequired
                    shouldDisplayFieldError={false}
                    fieldError={undefined}
                />
            </ConfirmationFieldsProvider>,
        );

        // When the user focuses it
        fireEvent(screen.getByLabelText('common.merchant'), 'focus');

        // Then the screen gets the ref of the mounted input
        expect(onActiveFieldChange).toHaveBeenCalledTimes(1);
        expect(isTextInputRef(onActiveFieldChange.mock.lastCall?.at(0)?.current ?? null)).toBe(true);
    });
});
