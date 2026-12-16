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

/** A context menu payload whose stored guided setup flag differs from the selector's answer, to tell which one an action passes on */
function buildPayload(storedHasCompletedGuidedSetupFlow: boolean | undefined) {
    return createMock<ContextMenuActionsModule.ContextMenuActionPayload>({
        reportAction: REPORT_ACTION,
        originalReport: ORIGINAL_REPORT,
        currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
        currentUserPersonalDetails: {accountID: CURRENT_USER_ACCOUNT_ID},
        isSelfTourViewed: true,
        hasCompletedGuidedSetupFlow: true,
        storedHasCompletedGuidedSetupFlow,
    });
}

describe('ContextMenuActions guided setup flag', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('Reply in thread', () => {
        it.each([
            ['the stored flag when the NVP has one', false],
            ['no flag when the NVP has none, so openReport treats the flow as not completed', undefined],
        ])('passes %s when opening the thread', (_description, storedFlag) => {
            // Given a context menu whose onboarding NVP holds the stored flag, while the selector reads the flow as finished
            const navigateToAndOpenChildReportSpy = jest.spyOn(require('@userActions/Report'), 'navigateToAndOpenChildReport').mockImplementation(() => {});

            // When Reply in thread is pressed
            pressReplyInThread(false, buildPayload(storedFlag));

            // Then the thread is opened with the stored flag, so guided setup is not skipped for a user who never finished it
            expect(navigateToAndOpenChildReportSpy).toHaveBeenCalledTimes(1);
            expect(navigateToAndOpenChildReportSpy.mock.calls.at(0)?.at(8)).toBe(storedFlag);
        });
    });

    describe('Explain', () => {
        it.each([
            ['the stored flag when the NVP has one', false],
            ['no flag when the NVP has none, so openReport treats the flow as not completed', undefined],
        ])('passes %s when creating the explanation thread', (_description, storedFlag) => {
            // Given a context menu whose onboarding NVP holds the stored flag, while the selector reads the flow as finished
            const explainSpy = jest.spyOn(require('@userActions/Report'), 'explain').mockImplementation(() => {});

            // When Explain is pressed
            pressExplain(false, buildPayload(storedFlag));

            // Then the explanation thread is created with the stored flag, so guided setup is not skipped for a user who never finished it
            expect(explainSpy).toHaveBeenCalledTimes(1);
            expect(explainSpy).toHaveBeenCalledWith(expect.objectContaining({originalReport: ORIGINAL_REPORT, isSelfTourViewed: true, hasCompletedGuidedSetupFlow: storedFlag}));
        });
    });
});
