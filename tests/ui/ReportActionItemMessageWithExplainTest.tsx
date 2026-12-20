import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ExportIntegration from '@components/ReportActionItem/ExportIntegration';

import {explain} from '@libs/actions/Report';

import {showContextMenu} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';
import ReportActionItemMessageWithExplain from '@pages/inbox/report/ReportActionItemMessageWithExplain';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/actions/Report', () => {
    const actual = jest.requireActual<Record<string, unknown>>('@libs/actions/Report');
    return {
        ...actual,
        explain: jest.fn(),
    };
});

jest.mock('@pages/inbox/report/ContextMenu/ReportActionContextMenu', () => ({showContextMenu: jest.fn(), hideContextMenu: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: () => true,
}));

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

    it.each([false, true])('gives export destinations their own link menu while preserving Explain (reasoning: %s)', async (withReasoning) => {
        // Given an export with two real destination URLs, optionally followed by Explain
        const destinations = ['https://system.netsuite.com/reimbursable?id=1&report=123', 'https://system.netsuite.com/card/2'];
        const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION> = {
            actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
            reportActionID: 'export1',
            reportID: ORIGINAL_REPORT_ID,
            created: '2026-12-20 00:00:00.000',
        };
        Object.assign(action, {
            originalMessage: {
                label: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite,
                reimbursableUrls: [destinations.at(0)],
                nonReimbursableUrls: [destinations.at(1)],
                ...(withReasoning ? {reasoning: 'Exported according to the workspace accounting settings.'} : {}),
            },
        });

        // When the export message is rendered and each destination is long pressed
        render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, HTMLEngineProvider]}>
                <ExportIntegration
                    action={action}
                    originalReport={originalReport}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        for (const destination of destinations) {
            fireEvent(screen.getByLabelText(destination), 'longPress', {preventDefault: jest.fn(), stopPropagation: jest.fn()});

            // Then the link menu receives that exact URL, not the message permalink
            expect(showContextMenu).toHaveBeenLastCalledWith(expect.objectContaining({type: CONST.CONTEXT_MENU_TYPES.LINK, selection: destination}));
        }

        // Then Explain remains an action, rather than a destination URL, and appears only when reasoning exists
        expect(screen.queryByLabelText(CONST.CONCIERGE_EXPLAIN_LINK_PATH)).toBeNull();
        if (withReasoning) {
            fireEvent.press(screen.getByText('Explain'));
            await waitForBatchedUpdatesWithAct();
            expect(explain).toHaveBeenCalledTimes(1);
            expect(explain).toHaveBeenCalledWith(expect.objectContaining({reportAction: action}));
        } else {
            expect(screen.queryByText('Explain')).toBeNull();
        }
    });

    it('keeps accounting record IDs as plain text', async () => {
        // Given an integration that returns record IDs instead of navigable URLs
        const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION> = {
            actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
            reportActionID: 'export2',
            created: '2026-12-20 00:00:00.000',
        };
        Object.assign(action, {originalMessage: {label: CONST.EXPORT_LABELS.INTACCT, reimbursableUrls: ['SI-123'], nonReimbursableUrls: ['SI-456', 'SI-789']}});

        // When the export is rendered through the shared HTML path
        render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, HTMLEngineProvider]}>
                <ExportIntegration
                    action={action}
                    originalReport={originalReport}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then both expense types remain visible without exposing record IDs as hyperlinks
        expect(screen.getByText(/out-of-pocket expenses/)).toBeOnTheScreen();
        expect(screen.getByText(/company card expenses/)).toBeOnTheScreen();
        expect(screen.queryAllByRole(CONST.ROLE.LINK)).toHaveLength(0);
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
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_EMAIL},
                    [MENTIONED_USER_ACCOUNT_ID]: {accountID: MENTIONED_USER_ACCOUNT_ID, login: 'mentioned@other.test'},
                },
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
