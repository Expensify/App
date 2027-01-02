import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import MentionWhisperContent from '@pages/inbox/report/actionContents/MentionWhisperContent';

import {resolveActionableMentionWhisper} from '@userActions/Report';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('@userActions/Report', () => ({
    resolveActionableMentionWhisper: jest.fn(),
}));
jest.mock('@components/RenderHTML', () => () => null);
jest.mock('@hooks/useReportIsArchived', () => ({
    __esModule: true,
    default: jest.fn(() => false),
}));

const THREAD_REPORT_ID = '30';
const EXPENSE_REPORT_ID = '31';

const threadReport: Report = {
    reportID: THREAD_REPORT_ID,
    parentReportID: EXPENSE_REPORT_ID,
};

const expenseReport: Report = {
    reportID: EXPENSE_REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
};

const action = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER>>({
    reportActionID: '30001',
    actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
    created: '2025-07-12 09:03:17.653',
    message: [{type: 'COMMENT', html: 'Mentioned @user1', text: 'Mentioned @user1'}],
    originalMessage: {inviteeAccountIDs: [200], inviteeEmails: ['user1@example.com']},
});

describe('MentionWhisperContent', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(() => {
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        jest.mocked(resolveActionableMentionWhisper).mockClear();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it("passes the stored report above the action's report when the whisper is resolved", async () => {
        // Given a whisper in a transaction thread opened on its own, so parentReport is the thread itself, and the expense report above it is stored
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, threadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`, expenseReport);
        });
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <MentionWhisperContent
                    action={action}
                    originalReportID={THREAD_REPORT_ID}
                    actionOwnerReportStable={threadReport}
                    parentReport={threadReport}
                    policyID={undefined}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user invites the mentioned people to the chat
        fireEvent.press(screen.getByText('Invite to chat only'));

        // Then the action gets the expense report from the caller, because it no longer reads it from the store itself
        expect(resolveActionableMentionWhisper).toHaveBeenCalledWith(
            expect.objectContaining({reportID: THREAD_REPORT_ID}),
            action,
            CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE,
            false,
            expect.any(Number),
            threadReport,
            expect.objectContaining({reportID: EXPENSE_REPORT_ID}),
        );
    });

    it('passes no report above when the action report has no parent', async () => {
        // Given a whisper in a chat that has no parent report
        const chatReport: Report = {reportID: THREAD_REPORT_ID};
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, chatReport);
        });
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <MentionWhisperContent
                    action={action}
                    originalReportID={THREAD_REPORT_ID}
                    actionOwnerReportStable={chatReport}
                    policyID={undefined}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user invites the mentioned people to the chat
        fireEvent.press(screen.getByText('Invite to chat only'));

        // Then no report above is passed, since there is none to add the invitees to
        expect(jest.mocked(resolveActionableMentionWhisper).mock.calls.at(0)?.at(6)).toBeUndefined();
    });
});
