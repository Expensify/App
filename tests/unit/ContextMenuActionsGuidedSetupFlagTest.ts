import type * as ContextMenuActionsModule from '@pages/inbox/report/ContextMenu/ContextMenuActions';

import CONST from '@src/CONST';
import type {Report, ReportAction} from '@src/types/onyx';

import createMock from '../utils/createMock';

jest.mock('expo-web-browser', () => ({
    openAuthSessionAsync: jest.fn(),
}));
jest.mock('@components/Reactions/MiniQuickEmojiReactions', () => 'MiniQuickEmojiReactions');
jest.mock('@components/Reactions/QuickEmojiReactions', () => 'QuickEmojiReactions');

const {default: ContextMenuActions} = jest.requireActual<typeof ContextMenuActionsModule>('@pages/inbox/report/ContextMenu/ContextMenuActions');

function getOnPress(sentryLabel: string) {
    const action = ContextMenuActions.find((contextMenuAction) => 'sentryLabel' in contextMenuAction && contextMenuAction.sentryLabel === sentryLabel);
    if (!action || !('onPress' in action)) {
        throw new Error(`Context menu action ${sentryLabel} was not found`);
    }
    return action.onPress;
}

const pressReplyInThread = getOnPress(CONST.SENTRY_LABEL.CONTEXT_MENU.REPLY_IN_THREAD);
const pressExplain = getOnPress(CONST.SENTRY_LABEL.CONTEXT_MENU.EXPLAIN);

const CURRENT_USER_ACCOUNT_ID = 1;
const ORIGINAL_REPORT = createMock<Report>({reportID: 'original1'});
const REPORT_ACTION = createMock<ReportAction>({reportActionID: 'comment1', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, actorAccountID: 2});

/** A context menu payload holding the guided setup flag the onboarding selector derived */
function buildPayload(hasCompletedGuidedSetupFlow: boolean) {
    return createMock<ContextMenuActionsModule.ContextMenuActionPayload>({
        reportAction: REPORT_ACTION,
        originalReport: ORIGINAL_REPORT,
        currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
        currentUserPersonalDetails: {accountID: CURRENT_USER_ACCOUNT_ID},
        isSelfTourViewed: true,
        hasCompletedGuidedSetupFlow,
    });
}

describe('ContextMenuActions guided setup flag', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('Reply in thread', () => {
        it.each([
            ['a completed guided setup', true],
            ['a pending guided setup', false],
        ])('passes %s when opening the thread', (_description, hasCompletedGuidedSetupFlow) => {
            // Given a context menu holding the guided setup flag the onboarding selector derived
            const navigateToAndOpenChildReportSpy = jest.spyOn(require('@userActions/Report'), 'navigateToAndOpenChildReport').mockImplementation(() => {});

            // When Reply in thread is pressed
            pressReplyInThread(false, buildPayload(hasCompletedGuidedSetupFlow));

            // Then the thread is opened with that flag, so guided setup is sent only to a user who has not finished it
            expect(navigateToAndOpenChildReportSpy).toHaveBeenCalledTimes(1);
            expect(navigateToAndOpenChildReportSpy.mock.calls.at(0)?.at(8)).toBe(hasCompletedGuidedSetupFlow);
        });
    });

    describe('Explain', () => {
        it.each([
            ['a completed guided setup', true],
            ['a pending guided setup', false],
        ])('passes %s when creating the explanation thread', (_description, hasCompletedGuidedSetupFlow) => {
            // Given a context menu holding the guided setup flag the onboarding selector derived
            const explainSpy = jest.spyOn(require('@userActions/Report'), 'explain').mockImplementation(() => {});

            // When Explain is pressed
            pressExplain(false, buildPayload(hasCompletedGuidedSetupFlow));

            // Then the explanation thread is created with that flag, so guided setup is sent only to a user who has not finished it
            expect(explainSpy).toHaveBeenCalledTimes(1);
            expect(explainSpy).toHaveBeenCalledWith(expect.objectContaining({originalReport: ORIGINAL_REPORT, isSelfTourViewed: true, hasCompletedGuidedSetupFlow}));
        });
    });
});
