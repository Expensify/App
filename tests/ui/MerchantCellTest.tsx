import {fireEvent, render, screen} from '@testing-library/react-native';

import type EditableCell from '@components/EditableCell/EditableCell';
import type TextInput from '@components/TextInput';
import MerchantOrDescriptionCell from '@components/TransactionItemRow/DataCells/MerchantCell';

import {flushExpenseTableEditDrafts, startExpenseTableEdit} from '@libs/actions/ExpenseTableEdit';
import showInlineEditError from '@libs/showInlineEditError';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {PressableProps, TextInputProps, TextProps} from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useKeyboardShortcut', () => jest.fn());
jest.mock('@libs/showInlineEditError', () => jest.fn());
jest.mock('@components/TextWithTooltip', () => () => null);
jest.mock('@components/EditableCell', () => ({
    ...jest.requireActual<Record<string, unknown>>('@components/EditableCell'),
    EditableCell: ({children, isEditing, editContent, onStartEditing}: React.ComponentProps<typeof EditableCell>) => {
        const {Pressable: MockPressable} = jest.requireActual<{Pressable: React.ComponentType<PressableProps>}>('react-native');
        return isEditing ? (
            editContent
        ) : (
            <MockPressable
                testID="start-editing"
                role="button"
                onPress={onStartEditing}
            >
                {children}
            </MockPressable>
        );
    },
}));
jest.mock('@components/TextInput', () => ({
    __esModule: true,
    default: ({errorText, value, onChangeText, onBlur, onSubmitEditing, accessibilityLabel}: React.ComponentProps<typeof TextInput>) => {
        const {TextInput: MockTextInput, Text: MockText} = jest.requireActual<{TextInput: React.ComponentType<TextInputProps>; Text: React.ComponentType<TextProps>}>('react-native');
        return (
            <>
                <MockTextInput
                    value={value}
                    onChangeText={onChangeText}
                    onBlur={onBlur}
                    onSubmitEditing={onSubmitEditing}
                    accessibilityLabel={accessibilityLabel}
                />
                <MockText>{errorText}</MockText>
            </>
        );
    },
}));

describe('inline expense description validation', () => {
    beforeEach(() => jest.clearAllMocks());

    it('retains oversized input with a visible error toast and saves it after correction', () => {
        // Given a description cell with a changed value that exceeds the parsed HTML byte limit
        const onSave = jest.fn();
        render(
            <MerchantOrDescriptionCell
                merchantOrDescription="Original"
                shouldShowTooltip={false}
                isDescription
                canEdit
                onSave={onSave}
            />,
        );
        fireEvent.press(screen.getByTestId('start-editing'));
        const description = 'é'.repeat(501);
        fireEvent.changeText(screen.getByLabelText('common.description'), description);

        // When the user tries to save, including the blur that follows submit
        fireEvent(screen.getByLabelText('common.description'), 'submitEditing');
        fireEvent(screen.getByLabelText('common.description'), 'blur');

        // Then the draft stays editable and the error uses a toast outside the clipped cell
        expect(screen.getByLabelText('common.description').props.value).toBe(description);
        expect(showInlineEditError).toHaveBeenCalledWith('iou.error.descriptionTooLong');
        expect(onSave).not.toHaveBeenCalled();

        // When the user shortens the description to exactly 1,000 UTF-8 bytes
        const correctedDescription = 'é'.repeat(500);
        fireEvent.changeText(screen.getByLabelText('common.description'), correctedDescription);
        fireEvent(screen.getByLabelText('common.description'), 'submitEditing');

        // Then the corrected draft is saved and the editor closes
        expect(onSave).toHaveBeenCalledTimes(1);
        expect(onSave).toHaveBeenCalledWith(correctedDescription);
        expect(screen.queryByLabelText('common.description')).toBeNull();
        expect(screen.queryByText('iou.error.descriptionTooLong')).toBeNull();
    });

    it('closes an unchanged description without validation or a request', () => {
        // Given an unchanged saved description above the limit
        const onSave = jest.fn();
        render(
            <MerchantOrDescriptionCell
                merchantOrDescription={'é'.repeat(501)}
                shouldShowTooltip={false}
                isDescription
                canEdit
                onSave={onSave}
            />,
        );
        fireEvent.press(screen.getByTestId('start-editing'));

        // When the user saves without editing
        fireEvent(screen.getByLabelText('common.description'), 'submitEditing');

        // Then there is no error or save callback because the original value is not resubmitted
        expect(onSave).not.toHaveBeenCalled();
        expect(showInlineEditError).not.toHaveBeenCalled();
        expect(screen.queryByLabelText('common.description')).toBeNull();
        expect(screen.queryByText('iou.error.descriptionTooLong')).toBeNull();
    });
});

describe('table edit mode merchant cell', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        startExpenseTableEdit(1);
        await waitForBatchedUpdates();
    });

    it('shows the new expense value when the list recycles the cell for another expense with the same merchant', async () => {
        // Given a drafting merchant cell where the user typed a new merchant for the first expense
        const renderCell = (transactionID: string) => (
            <MerchantOrDescriptionCell
                merchantOrDescription="Coffee shop"
                shouldShowTooltip={false}
                canEdit
                onSave={jest.fn()}
                draftTransactionID={transactionID}
            />
        );
        const {rerender} = render(renderCell('transaction-1'));
        fireEvent.changeText(screen.getByLabelText('common.merchant'), 'Bakery');
        await waitForBatchedUpdates();

        // When the list reuses the same cell instance for a second expense whose merchant matches the first one's original
        rerender(renderCell('transaction-2'));
        await waitForBatchedUpdates();

        // Then the cell shows the second expense's own merchant, so a blur cannot draft the first expense's text under it
        expect(screen.getByLabelText('common.merchant').props.value).toBe('Coffee shop');
        const drafts = (await Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT))?.drafts;
        expect(drafts?.['transaction-1']?.merchant).toBe('Bakery');
        expect(drafts?.['transaction-2']).toBeUndefined();
    });

    it('puts the original merchant back when the merchant is cleared', async () => {
        // Given a drafting merchant cell, which could be an unreported expense that can have no merchant
        render(
            <MerchantOrDescriptionCell
                merchantOrDescription="Coffee shop"
                shouldShowTooltip={false}
                canEdit
                onSave={jest.fn()}
                draftTransactionID="transaction-1"
            />,
        );
        const input = screen.getByLabelText('common.merchant');

        // When the user clears the merchant and leaves the cell
        fireEvent.changeText(input, '');
        fireEvent(input, 'blur');
        await waitForBatchedUpdates();

        // Then the cell goes back to the old merchant and no change is drafted, because an empty merchant is never allowed
        expect(screen.getByLabelText('common.merchant').props.value).toBe('Coffee shop');
        expect((await Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT))?.drafts?.['transaction-1']?.merchant).toBeUndefined();
    });

    it('keeps an invalid merchant in the cell and shows its error when the cell is left', async () => {
        // Given a drafting merchant cell
        render(
            <MerchantOrDescriptionCell
                merchantOrDescription="Coffee shop"
                shouldShowTooltip={false}
                canEdit
                onSave={jest.fn()}
                draftTransactionID="transaction-1"
            />,
        );
        const input = screen.getByLabelText('common.merchant');

        // When the user types a merchant past the limit and leaves the cell
        const tooLongMerchant = 'M'.repeat(CONST.MERCHANT_NAME_MAX_BYTES + 1);
        fireEvent.changeText(input, tooLongMerchant);
        fireEvent(input, 'blur');
        await waitForBatchedUpdates();

        // Then the error shows and the typed merchant stays, like inline edit, so the user can fix it instead of retyping it
        expect(showInlineEditError).toHaveBeenCalledTimes(1);
        expect(screen.getByLabelText('common.merchant').props.value).toBe(tooLongMerchant);
        flushExpenseTableEditDrafts();
        await waitForBatchedUpdates();
        expect((await Onyx.get(ONYXKEYS.EXPENSE_TABLE_EDIT))?.drafts?.['transaction-1']?.merchant).toBe(tooLongMerchant);
    });
});
