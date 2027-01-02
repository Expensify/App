import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {IsInSidePanelContext} from '@hooks/useIsInSidePanel';

import type * as ReportActionsModule from '@libs/actions/Report';
import {navigateToAndOpenChildReport} from '@libs/actions/Report';
import Navigation from '@libs/Navigation/Navigation';

import ReportActionItemThread from '@pages/inbox/report/ReportActionItemThread';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Report, ReportAction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomReportAction from '../utils/collections/reportActions';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const AGENT_ACCOUNT_ID = 9001;
const FIRST_COMMENTER_ACCOUNT_ID = 111;
const SECOND_COMMENTER_ACCOUNT_ID = 222;
const SUPPORT_TICKET_REPORT_ID = '3';

// Captures the account IDs handed to the avatar stack, which is what decides whose avatars the thread row shows.
let mockCapturedAccountIDs: number[] | undefined;

jest.mock('@components/Avatar/connected/MultiAccountAvatar', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const {View} = require('react-native');
    return ({accountIDs}: {accountIDs: number[]}) => {
        mockCapturedAccountIDs = accountIDs;
        return <View testID="MockedMultiAccountAvatar" />;
    };
});

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
}));

const mockOpenSidePanel = jest.fn();
jest.mock('@hooks/useSidePanelActions', () => () => ({openSidePanel: mockOpenSidePanel}));

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn(() => false));

// Only the thread opener is replaced, so the support ticket flow below still runs the real action
jest.mock('@libs/actions/Report', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Report'),
    navigateToAndOpenChildReport: jest.fn(),
}));

const mockNavigate = jest.mocked(Navigation.navigate);
const mockNavigateToAndOpenChildReport = jest.mocked(navigateToAndOpenChildReport);

function buildReportAction(childOldestFourAccountIDs: string | undefined): ReportAction {
    return {
        ...createRandomReportAction(1),
        childReportID: '2',
        childVisibleActionCount: 0,
        childOldestFourAccountIDs,
    };
}

function buildSupportTicketAction(childReportID: string | undefined): ReportAction {
    return {
        ...createRandomReportAction(1),
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        childType: CONST.REPORT.TYPE.SUPPORT_TICKET,
        childReportID,
        childVisibleActionCount: 2,
        childCommenterCount: 1,
        childOldestFourAccountIDs: `${FIRST_COMMENTER_ACCOUNT_ID}`,
    };
}

function renderThread(reportAction: ReportAction, processingAgentIDs?: number[], isInSidePanel = false) {
    return render(
        <IsInSidePanelContext.Provider value={isInSidePanel}>
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <ReportActionItemThread
                    report={undefined}
                    reportAction={reportAction}
                    isHovered={false}
                    onSecondaryInteraction={jest.fn()}
                    isEditingInline={false}
                    processingAgentIDs={processingAgentIDs}
                />
            </ComposeProviders>
        </IsInSidePanelContext.Provider>,
    );
}

describe('ReportActionItemThread', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(() => {
        mockCapturedAccountIDs = undefined;
    });

    it.each([
        ['an empty string', ''],
        ['missing', undefined],
    ])('should show the processing agent when the oldest participants list is %s', async (_case, childOldestFourAccountIDs) => {
        // Given a thread with no replies yet, where an agent is still working on its reply
        // When the thread row renders
        renderThread(buildReportAction(childOldestFourAccountIDs), [AGENT_ACCOUNT_ID]);
        await waitForBatchedUpdatesWithAct();

        // Then the agent's avatar is shown, instead of a placeholder for the empty participants list
        expect(mockCapturedAccountIDs).toEqual([AGENT_ACCOUNT_ID]);
    });

    it.each([
        [0, 0, 'Thinking...'],
        [1, 0, 'Thinking...'],
        [1, 1, '1 Reply'],
    ] as const)('should label a processing report preview with action count %i and commenter count %i as "%s"', async (actionCount, commenterCount, expectedLabel) => {
        // Given a report preview where a visible action may have no commenter
        const reportAction = {
            ...buildReportAction(commenterCount ? String(FIRST_COMMENTER_ACCOUNT_ID) : ''),
            actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
            childVisibleActionCount: actionCount,
            childCommenterCount: commenterCount,
        };

        // When an agent starts reviewing the report
        renderThread(reportAction, [AGENT_ACCOUNT_ID]);
        await waitForBatchedUpdatesWithAct();

        // Then the visible and accessible labels count only saved replies
        expect(screen.getByText(expectedLabel)).toBeOnTheScreen();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: expectedLabel})).toBeOnTheScreen();
    });

    it('should keep showing the existing participants while an agent is processing', async () => {
        // Given a thread that already has replies, where an agent is still working on its reply
        // When the thread row renders
        renderThread(buildReportAction(`${FIRST_COMMENTER_ACCOUNT_ID},${SECOND_COMMENTER_ACCOUNT_ID}`), [AGENT_ACCOUNT_ID]);
        await waitForBatchedUpdatesWithAct();

        // Then the existing participants still take priority over the processing agent
        expect(mockCapturedAccountIDs).toEqual([FIRST_COMMENTER_ACCOUNT_ID, SECOND_COMMENTER_ACCOUNT_ID]);
    });

    it('should not pass placeholder account IDs when no agent is processing', async () => {
        // Given a thread with no replies yet and no agent processing
        // When the thread row renders
        renderThread(buildReportAction(''));
        await waitForBatchedUpdatesWithAct();

        // Then no account IDs are passed, so the avatar stack draws its own single placeholder
        expect(mockCapturedAccountIDs).toEqual([]);
    });

    it('should open the thread in the side panel when the replies row is pressed there', async () => {
        // Given a thread row rendered in the side panel, whose thread report is already loaded, with the real thread opener
        mockNavigate.mockClear();
        mockNavigateToAndOpenChildReport.mockImplementationOnce(jest.requireActual<typeof ReportActionsModule>('@libs/actions/Report').navigateToAndOpenChildReport);
        const reportAction = buildReportAction(`${FIRST_COMMENTER_ACCOUNT_ID}`);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportAction.childReportID}`, {reportID: reportAction.childReportID});
        renderThread(reportAction, undefined, true);
        await waitForBatchedUpdatesWithAct();

        // When the replies row is pressed
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON));
        await waitForBatchedUpdatesWithAct();

        // Then the side panel switches to the thread, and the main pane does not navigate
        expect(mockOpenSidePanel).toHaveBeenCalledWith({reportID: reportAction.childReportID});
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    describe('support ticket replies', () => {
        beforeEach(async () => {
            mockNavigate.mockClear();
            await Onyx.clear();
        });

        it('should open the ticket without writing an optimistic chat over it when the ticket is not loaded yet', async () => {
            // Given a support ticket preview with replies, whose ticket report is not loaded in Onyx yet
            renderThread(buildSupportTicketAction(SUPPORT_TICKET_REPORT_ID));
            await waitForBatchedUpdatesWithAct();

            // When the replies row is pressed
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON));
            await waitForBatchedUpdatesWithAct();

            // Then the ticket opens, and its report is left as is instead of being turned into a plain chat
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(SUPPORT_TICKET_REPORT_ID));
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${SUPPORT_TICKET_REPORT_ID}`)).toBeUndefined();
        });

        it('should not navigate when the support ticket has no report ID', async () => {
            // Given a support ticket preview with replies but no ticket report ID
            renderThread(buildSupportTicketAction(undefined));
            await waitForBatchedUpdatesWithAct();

            // When the replies row is pressed
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON));
            await waitForBatchedUpdatesWithAct();

            // Then nothing is opened, instead of a new chat thread being created
            expect(mockNavigate).not.toHaveBeenCalled();
        });
    });

    describe('opening a thread', () => {
        const CURRENT_USER_ACCOUNT_ID = 1;
        const CONCIERGE_REPORT_ID = '100';
        const conciergeChat: Report = {reportID: CONCIERGE_REPORT_ID, type: CONST.REPORT.TYPE.CHAT};

        beforeEach(async () => {
            mockNavigateToAndOpenChildReport.mockClear();
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user@test.com'},
                [ONYXKEYS.NVP_INTRO_SELECTED]: {choice: CONST.ONBOARDING_CHOICES.SUBMIT},
                [ONYXKEYS.CONCIERGE_REPORT_ID]: CONCIERGE_REPORT_ID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_REPORT_ID}`, conciergeChat);
        });

        it('passes the guided setup flag, so a new thread carries guided setup data only while the flow is not finished', async () => {
            // Given a user whose onboarding NVP says the guided setup flow is not finished and the tour was viewed
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false, selfTourViewed: true});
            renderThread(buildReportAction(`${FIRST_COMMENTER_ACCOUNT_ID}`));
            await waitForBatchedUpdatesWithAct();

            // When the replies row is pressed
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON));
            await waitForBatchedUpdatesWithAct();

            // Then the thread is opened with the tour state and the guided setup flag read from the NVP
            expect(mockNavigateToAndOpenChildReport).toHaveBeenCalledTimes(1);
            const args = mockNavigateToAndOpenChildReport.mock.calls.at(0) ?? [];
            expect(args.at(6)).toBe(true);
            expect(args.at(7)).toEqual(expect.objectContaining({reportID: CONCIERGE_REPORT_ID}));
            expect(args.at(8)).toBe(false);
        });

        it('passes a completed guided setup when the NVP has no flag, so no duplicate onboarding tasks are sent', async () => {
            // Given an onboarding NVP without the guided setup flag
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {selfTourViewed: false});
            renderThread(buildReportAction(`${FIRST_COMMENTER_ACCOUNT_ID}`));
            await waitForBatchedUpdatesWithAct();

            // When the replies row is pressed
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON));
            await waitForBatchedUpdatesWithAct();

            // Then the missing flag is passed as `true`, the same as every other caller, so guided setup is skipped
            expect(mockNavigateToAndOpenChildReport).toHaveBeenCalledTimes(1);
            const args = mockNavigateToAndOpenChildReport.mock.calls.at(0) ?? [];
            expect(args.at(6)).toBe(false);
            expect(args.at(8)).toBe(true);
        });
    });
});
