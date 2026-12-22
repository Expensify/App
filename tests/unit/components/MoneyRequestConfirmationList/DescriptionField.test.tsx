import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import HTMLEngineProvider from '@components/HTMLEngineProvider';
import type {OnActiveFieldChange} from '@components/MoneyRequestConfirmationFields/context';
import ConfirmationFieldsProvider from '@components/MoneyRequestConfirmationFields/Provider';
import DescriptionField from '@components/MoneyRequestConfirmationList/sections/DescriptionField';
import ExpenseFormLayoutContext, {dropdownRowsExpenseFormLayout} from '@components/MoneyRequestConfirmationList/sections/ExpenseFormLayoutContext';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../../utils/waitForBatchedUpdates';

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));

const TRANSACTION_ID = '1';
const REPORT_ID = 'reportID';

const MULTI_LINE_MARKDOWN_DESCRIPTION = '*Team lunch*\n_Client visit_\nParking\nTaxi home';

const renderReadOnlyDescription = () =>
    render(
        <HTMLEngineProvider>
            <ConfirmationFieldsProvider
                transactionID={TRANSACTION_ID}
                reportID={REPORT_ID}
                action={CONST.IOU.ACTION.CREATE}
                iouType={CONST.IOU.TYPE.SUBMIT}
                isReadOnly
            >
                <ExpenseFormLayoutContext.Provider value={dropdownRowsExpenseFormLayout}>
                    <DescriptionField
                        isDescriptionRequired={false}
                        policy={undefined}
                    />
                </ExpenseFormLayoutContext.Provider>
            </ConfirmationFieldsProvider>
        </HTMLEngineProvider>,
    );

describe('DescriptionField', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('shows the confirmation validation error without discarding the editable description', async () => {
        // Given an oversized description that confirmation has flagged
        const description = 'é'.repeat(501);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            comment: {comment: description},
        });
        await waitForBatchedUpdates();

        // When the editable field receives that error from the confirmation error pipeline
        render(
            <ConfirmationFieldsProvider
                transactionID={TRANSACTION_ID}
                reportID={REPORT_ID}
                action={CONST.IOU.ACTION.CREATE}
                iouType={CONST.IOU.TYPE.SUBMIT}
            >
                <DescriptionField
                    isDescriptionRequired={false}
                    policy={undefined}
                    fieldError="iou.error.descriptionTooLong"
                />
            </ConfirmationFieldsProvider>,
        );

        // Then the actionable message is rendered and the rejected draft remains editable
        expect(await screen.findByText('iou.error.descriptionTooLong')).toBeOnTheScreen();
        expect(screen.getByLabelText('common.description').props.value).toBe(description);
    });

    it('renders a locked multi-line markdown description as formatted text, without clamping its lines', async () => {
        // Given an expense whose description spans several lines and uses markdown
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: REPORT_ID,
            comment: {comment: MULTI_LINE_MARKDOWN_DESCRIPTION},
        });
        await waitForBatchedUpdates();

        // When the bordered form renders the description as a locked row, which is the path that regressed in #101301
        renderReadOnlyDescription();

        // Then every line is shown, so the row does not cut the description down to its first lines
        await waitFor(() => {
            expect(screen.getAllByText(/Team lunch/).length).toBeGreaterThan(0);
        });
        expect(screen.getAllByText(/Client visit/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/Parking/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/Taxi home/).length).toBeGreaterThan(0);

        // And no line limit is set on the text, since Jest renders clamped text in full and would not catch it otherwise
        for (const lastLine of screen.getAllByText(/Taxi home/)) {
            expect(lastLine.props.numberOfLines).toBeUndefined();
        }

        // And the markdown is rendered rather than shown as raw markup
        expect(screen.queryAllByText(/[*_]/)).toHaveLength(0);
    });

    it.each([
        {condition: 'the discard prompt covers the form', isDiscardModalVisible: true, didConfirm: false, isReadOnly: true},
        {condition: 'the expense was confirmed', isDiscardModalVisible: false, didConfirm: true, isReadOnly: true},
        {condition: 'the user is entering the description', isDiscardModalVisible: false, didConfirm: false, isReadOnly: false},
    ])('makes the description input read-only only when it must not take focus: $condition', ({isDiscardModalVisible, didConfirm, isReadOnly}) => {
        // Given the editable description input of a new expense, while the discard prompt shows, after the expense was confirmed, or during normal entry
        render(
            <HTMLEngineProvider>
                <ConfirmationFieldsProvider
                    transactionID={TRANSACTION_ID}
                    reportID={REPORT_ID}
                    action={CONST.IOU.ACTION.CREATE}
                    iouType={CONST.IOU.TYPE.SUBMIT}
                    isDiscardModalVisible={isDiscardModalVisible}
                    didConfirm={didConfirm}
                >
                    <DescriptionField
                        isDescriptionRequired={false}
                        policy={undefined}
                    />
                </ConfirmationFieldsProvider>
            </HTMLEngineProvider>,
        );

        // When the input renders
        const descriptionInput = screen.getByLabelText('common.description');

        // Then the prompt keeps it from taking the focus iOS restores after a cancelled back swipe, a confirmed expense can't change, and normal entry stays editable
        expect(descriptionInput).toHaveProp('readOnly', isReadOnly);
    });
});

describe('DescriptionField active field', () => {
    it('reports the description input when the user focuses it, so cancelling the discard prompt can put the cursor back there', () => {
        // Given the editable description input of a new expense
        const onActiveFieldChange = jest.fn<void, Parameters<OnActiveFieldChange>>();
        render(
            <HTMLEngineProvider>
                <ConfirmationFieldsProvider
                    transactionID={TRANSACTION_ID}
                    reportID={REPORT_ID}
                    action={CONST.IOU.ACTION.CREATE}
                    iouType={CONST.IOU.TYPE.SUBMIT}
                    onActiveFieldChange={onActiveFieldChange}
                >
                    <DescriptionField
                        isDescriptionRequired={false}
                        policy={undefined}
                    />
                </ConfirmationFieldsProvider>
            </HTMLEngineProvider>,
        );

        // When the user focuses it
        fireEvent(screen.getByLabelText('common.description'), 'focus');

        // Then the screen gets the ref of the mounted input
        expect(onActiveFieldChange).toHaveBeenCalledTimes(1);
        expect(isTextInputRef(onActiveFieldChange.mock.lastCall?.at(0)?.current ?? null)).toBe(true);
    });
});
