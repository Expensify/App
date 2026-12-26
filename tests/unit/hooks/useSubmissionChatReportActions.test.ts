import {renderHook} from '@testing-library/react-native';

import {buildParticipantsFromAccountIDs} from '@libs/ReportUtils';

import useSubmissionChatReportActions from '@pages/iou/request/step/confirmation/submission/useSubmissionChatReportActions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction, ReportActions} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import {buildChatReport, CURRENT_USER_ACCOUNT_ID, OTHER_USER_PARTICIPANT, REPORT_ID} from '../../utils/expenseSubmissionTestUtils';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const reportChatActions: ReportActions = {reportChatAction: createMock<ReportAction>({reportActionID: 'reportChatAction'})};
const participantChatActions: ReportActions = {participantChatAction: createMock<ReportAction>({reportActionID: 'participantChatAction'})};

describe('useSubmissionChatReportActions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, reportChatActions);
    });

    it('reads the actions of the report chat and of the participant 1:1 chat', async () => {
        // Given a chat report and a participant who already has a 1:1 chat with the current user
        const oneOnOneChatReportID = 'one-on-one-chat-1';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oneOnOneChatReportID}`, participantChatActions);
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID});
        await Onyx.merge(
            `${ONYXKEYS.COLLECTION.REPORT}${oneOnOneChatReportID}`,
            buildChatReport({
                reportID: oneOnOneChatReportID,
                participants: buildParticipantsFromAccountIDs([CURRENT_USER_ACCOUNT_ID, OTHER_USER_PARTICIPANT.accountID ?? CONST.DEFAULT_NUMBER_ID]),
            }),
        );

        // When the hook reads the chats
        const {result} = renderHook(() => useSubmissionChatReportActions(buildChatReport(), OTHER_USER_PARTICIPANT, CURRENT_USER_ACCOUNT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then both chats' actions are returned, because only the builder knows which of them the expense is added to.
        // The 1:1 chat's ID comes with them, so the builder only uses them when it picks that same chat.
        expect(result.current).toEqual({parentChatReportActions: reportChatActions, participantChatReportActions: participantChatActions, participantChatReportID: oneOnOneChatReportID});
    });

    it('reads the actions of the participant workspace chat', async () => {
        // Given a workspace participant, whose chat is the report the participant points to
        const workspaceChatReportID = 'workspace-chat-1';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${workspaceChatReportID}`, participantChatActions);

        // When the hook reads the chats for an expense from global create, which has no report
        const {result} = renderHook(() => useSubmissionChatReportActions(undefined, {reportID: workspaceChatReportID, isPolicyExpenseChat: true}, CURRENT_USER_ACCOUNT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the workspace chat's actions are returned for the participant, and there is no report chat to read
        expect(result.current).toEqual({parentChatReportActions: undefined, participantChatReportActions: participantChatActions, participantChatReportID: workspaceChatReportID});
    });

    it('reads the actions of the chat an expense report belongs to', async () => {
        // Given an expense report in the chat that holds the report actions
        const expenseReport = buildChatReport({reportID: 'expense-report-1', type: CONST.REPORT.TYPE.EXPENSE, chatReportID: REPORT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, buildChatReport());

        // When the hook reads the chats for an expense added to that expense report
        const {result} = renderHook(() => useSubmissionChatReportActions(expenseReport, OTHER_USER_PARTICIPANT, CURRENT_USER_ACCOUNT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the chat's actions are returned, since the report preview lives in the chat and not in the expense report
        expect(result.current.parentChatReportActions).toEqual(reportChatActions);
    });
});
