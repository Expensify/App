import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {explain} from '@libs/actions/Report';

import ReportActionItemMessageWithExplain from '@pages/inbox/report/ReportActionItemMessageWithExplain';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import {withPersonalDetails} from '../utils/PersonalDetailsTestUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/actions/Report', () => {
    const actual = jest.requireActual<Record<string, unknown>>('@libs/actions/Report');
    return {
        ...actual,
        explain: jest.fn(),
    };
});

const CURRENT_USER_ACCOUNT_ID = 1;
const MENTIONED_USER_ACCOUNT_ID = 2;
const CURRENT_USER_EMAIL = 'explainer@example.com';
const CONCIERGE_REPORT_ID = 'concierge1';
const ORIGINAL_REPORT_ID = 'report1';
const CONCIERGE_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_REPORT_ID}` as const;

const originalReport = {reportID: ORIGINAL_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE} as Report;
const conciergeChat = {reportID: CONCIERGE_REPORT_ID} as Report;
const reimbursedAction = {
    reportActionID: 'action1',
    actorAccountID: 2,
    actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
    created: '2026-10-20 00:00:00.000',
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- hasReasoning() reads the deprecated field for actions stored before the original-message migration.
    originalMessage: {reasoning: 'Routed through Corpay because the withdrawal account is outside the United States.'},
} as ReportAction;

describe('ReportActionItemMessageWithExplain', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it.each([
        ['account-ID', '<mention-user accountID="2"></mention-user>', '@mentioned@other.test'],
        ['login-text', '<mention-user>@mentioned@other.test</mention-user>', '@mentioned@other.test'],
        ['missing personal details', '<mention-user accountID="3"></mention-user>', '@Hidden'],
    ])('renders %s mentions alongside a working Explain link', async (_description, mentionHTML, expectedMention) => {
        // Given mention markup and a signed-in user whose details and Explain dependencies live in Onyx
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL},
                ...withPersonalDetails({
                    [CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_EMAIL},
                    [MENTIONED_USER_ACCOUNT_ID]: {accountID: MENTIONED_USER_ACCOUNT_ID, login: 'mentioned@other.test'},
                }),
                [ONYXKEYS.NVP_INTRO_SELECTED]: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                [ONYXKEYS.NVP_ONBOARDING]: {selfTourViewed: true},
                [ONYXKEYS.CONCIERGE_REPORT_ID]: CONCIERGE_REPORT_ID,
                [CONCIERGE_REPORT_KEY]: conciergeChat,
            });
        });

        render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, HTMLEngineProvider]}>
                <ReportActionItemMessageWithExplain
                    message={`changed the description from "${mentionHTML}" to "Updated ${mentionHTML}"`}
                    action={reimbursedAction}
                    childReport={undefined}
                    originalReport={originalReport}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then mentions in both descriptions remain visible despite the custom link handler
        expect(screen.getAllByText(expectedMention)).toHaveLength(2);

        // When the user presses the Explain link next to the mentions
        fireEvent.press(screen.getByText('Explain'));
        await waitForBatchedUpdatesWithAct();

        // Then explain receives the press-time reads, because the thread it creates depends on the tour state, intro choice and Concierge chat
        expect(explain).toHaveBeenCalledTimes(1);
        expect(explain).toHaveBeenCalledWith(
            expect.objectContaining({
                originalReport,
                reportAction: reimbursedAction,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                introSelected: expect.objectContaining({choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM}),
                isSelfTourViewed: true,
                conciergeChat: expect.objectContaining({reportID: CONCIERGE_REPORT_ID}),
            }),
        );
    });

    it('explains the action when Enter is pressed on the Explain link', async () => {
        // Given a message with an Explain link, which has no href, so the browser does not turn Enter into a press
        render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, HTMLEngineProvider]}>
                <ReportActionItemMessageWithExplain
                    message="Reimbursed via ACH"
                    action={reimbursedAction}
                    childReport={undefined}
                    originalReport={originalReport}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When a keyboard user presses Enter on it
        fireEvent(screen.getByText('Explain'), 'keyDown', {key: 'Enter', preventDefault: jest.fn()});
        await waitForBatchedUpdatesWithAct();

        // Then it explains the action, because the link must work without a mouse
        expect(explain).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['passes the stored guided setup flag when the NVP has one', {hasCompletedGuidedSetupFlow: false}, false],
        ['passes no flag when the NVP has none, so openReport keeps its own fallback instead of treating the flow as finished', {selfTourViewed: true}, undefined],
    ])('%s', async (_description, onboarding, expectedFlag) => {
        // Given a signed-in user whose onboarding NVP holds the given guided setup state
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL},
                [ONYXKEYS.NVP_INTRO_SELECTED]: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                [ONYXKEYS.NVP_ONBOARDING]: onboarding,
            });
        });

        render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, HTMLEngineProvider]}>
                <ReportActionItemMessageWithExplain
                    message="Reimbursed via ACH"
                    action={reimbursedAction}
                    childReport={undefined}
                    originalReport={originalReport}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user presses the Explain link
        fireEvent.press(screen.getByText('Explain'));
        await waitForBatchedUpdatesWithAct();

        // Then explain gets the stored flag as-is, because a missing flag must not be read as a finished guided setup flow
        expect(explain).toHaveBeenCalledTimes(1);
        expect(jest.mocked(explain).mock.calls.at(0)?.at(0)?.hasCompletedGuidedSetupFlow).toBe(expectedFlag);
    });
});
