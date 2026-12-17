// eslint-disable-next-line no-restricted-imports -- Namespace import is required to spy on ReportUtils without replacing the production module.
import * as ReportUtils from '@libs/ReportUtils';

import type * as ContextMenuActionsModule from '@pages/inbox/report/ContextMenu/ContextMenuActions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('expo-web-browser', () => ({
    openAuthSessionAsync: jest.fn(),
}));

jest.mock('@components/Reactions/MiniQuickEmojiReactions', () => 'MiniQuickEmojiReactions');
jest.mock('@components/Reactions/QuickEmojiReactions', () => 'QuickEmojiReactions');

const {default: ContextMenuActions} = jest.requireActual<typeof ContextMenuActionsModule>('@pages/inbox/report/ContextMenu/ContextMenuActions');

const unholdAction = ContextMenuActions.find((action) => 'textTranslateKey' in action && action.textTranslateKey === 'iou.unhold');
if (!unholdAction) {
    throw new Error('Unhold context menu action was not found');
}

const holdAction = ContextMenuActions.find((action) => 'textTranslateKey' in action && action.textTranslateKey === 'iou.hold');
if (!holdAction) {
    throw new Error('Hold context menu action was not found');
}

const CURRENT_USER_ACCOUNT_ID = 1;
const OTHER_USER_ACCOUNT_ID = 2;

describe('ContextMenuActions unhold action', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        // canHoldUnholdReportAction compares the hold action's actor with the signed-in account
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID});
        await waitForBatchedUpdates();
    });

    it.each([
        ['shows Unhold when the current user', CURRENT_USER_ACCOUNT_ID, true],
        ['hides Unhold when another user', OTHER_USER_ACCOUNT_ID, false],
    ])('%s put the IOU expense on hold', (_, holdActorAccountID, expectedShouldShow) => {
        // Given a held IOU expense whose hold action is passed in the payload, with nothing about that hold stored in Onyx
        const payload = createMock<Parameters<typeof unholdAction.shouldShow>[0]>({
            type: CONST.CONTEXT_MENU_TYPES.REPORT_ACTION,
            areHoldRequirementsMet: true,
            moneyRequestReport: {reportID: '10', type: CONST.REPORT.TYPE.IOU, stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED},
            moneyRequestAction: {reportActionID: '14', actionName: CONST.REPORT.ACTIONS.TYPE.IOU, actorAccountID: OTHER_USER_ACCOUNT_ID, childReportID: '11', message: [{html: ''}]},
            iouTransaction: {transactionID: '12', reportID: '10', comment: {hold: '13'}},
            holdReportAction: createMock<ReportAction>({reportActionID: '13', actionName: CONST.REPORT.ACTIONS.TYPE.HOLD, actorAccountID: holdActorAccountID}),
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
        });

        // When the context menu decides which actions to show
        const shouldShowUnhold = unholdAction.shouldShow(payload);

        // Then only the person who held an IOU expense sees Unhold, judged from the hold action in the payload
        expect(shouldShowUnhold).toBe(expectedShouldShow);
    });
});

describe('ContextMenuActions hold action', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('passes the money request report actions from the payload to the hold check', () => {
        // Given an expense on a submitted report, whose report actions the context menu already loaded into the payload
        const iouAction = createMock<ReportAction>({reportActionID: '14', actionName: CONST.REPORT.ACTIONS.TYPE.IOU, actorAccountID: CURRENT_USER_ACCOUNT_ID});
        const forwardedAction = createMock<ReportAction>({reportActionID: '15', actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED});
        const moneyRequestReportActions = {[iouAction.reportActionID]: iouAction, [forwardedAction.reportActionID]: forwardedAction};
        const payload = createMock<Parameters<typeof holdAction.shouldShow>[0]>({
            type: CONST.CONTEXT_MENU_TYPES.REPORT_ACTION,
            areHoldRequirementsMet: true,
            moneyRequestReport: {
                reportID: '10',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                managerID: OTHER_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            },
            moneyRequestAction: iouAction,
            iouTransaction: {transactionID: '12', reportID: '10', comment: {}},
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            personalDetails: {
                [CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: 'submitter@test.com'},
                [OTHER_USER_ACCOUNT_ID]: {accountID: OTHER_USER_ACCOUNT_ID, login: 'approver@test.com'},
            },
            moneyRequestReportActions,
        });
        const canHoldSpy = jest.spyOn(ReportUtils, 'canHoldUnholdReportAction');

        // When the context menu decides whether to show Hold
        holdAction.shouldShow(payload);

        // Then the hold check reads whether the report was forwarded from those actions rather than from Onyx
        expect(canHoldSpy).toHaveBeenCalledWith(
            payload.moneyRequestReport,
            payload.moneyRequestAction,
            undefined,
            payload.iouTransaction,
            undefined,
            CURRENT_USER_ACCOUNT_ID,
            undefined,
            'submitter@test.com',
            'approver@test.com',
            moneyRequestReportActions,
        );
    });
});
