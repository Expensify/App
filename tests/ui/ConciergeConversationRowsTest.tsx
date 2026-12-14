import {act, render, screen} from '@testing-library/react-native';

import {ConciergeMessageRow} from '@pages/concierge/ConciergeConversationRows';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

describe('ConciergeMessageRow', () => {
    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('uses the fallback until a generated title arrives and keeps the original message as its preview', async () => {
        // Given a saved Concierge message whose title job has not finished
        const reportID = '123';
        const reportActionID = '456';
        const message = createMock<ReportAction>({
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            reportActionID,
            actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
            message: [{type: 'COMMENT', html: '<h1>Expense reminder</h1>Please review the expenses.', text: 'Expense reminder\nPlease review the expenses.'}],
            originalMessage: {html: '<h1>Expense reminder</h1>Please review the expenses.', whisperedTo: []},
        });
        await act(async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, reportID);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {[reportActionID]: message});
        });
        render(
            <ConciergeMessageRow
                reportActionID={reportActionID}
                onPress={jest.fn()}
            />,
        );
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole('button', {name: 'Expense reminder'})).toBeTruthy();
        expect(screen.getByText('Please review the expenses.')).toBeTruthy();

        // When the normal Onyx message update delivers the generated title
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {[reportActionID]: {originalMessage: {conciergeConversationTitle: 'Pending expense approval'}}});
        });

        // Then the row updates without reopening it, and the full original message remains readable
        expect(screen.getByRole('button', {name: 'Pending expense approval'})).toBeTruthy();
        expect(screen.getByText('Expense reminder Please review the expenses.')).toBeTruthy();
    });
});
