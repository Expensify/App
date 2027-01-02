import {renderHook, waitFor} from '@testing-library/react-native';

import useWorkspaceChatsReportActions from '@hooks/useWorkspaceChatsReportActions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomReportAction from '../../utils/collections/reportActions';
import {createRandomReport} from '../../utils/collections/reports';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const POLICY_ID = 'policy1';
const OTHER_POLICY_ID = 'policy2';
const MEMBER_ACCOUNT_ID = 10;
const OTHER_MEMBER_ACCOUNT_ID = 11;

const MEMBER_CHAT_ID = '1';
const OTHER_MEMBER_CHAT_ID = '2';
const OTHER_POLICY_CHAT_ID = '3';
const ADMINS_ROOM_ID = '4';

function makeAction(index: number): ReportAction {
    return {...createRandomReportAction(index), actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW, childReportID: `child${index}`};
}

const memberChatAction = makeAction(1);
const otherMemberChatAction = makeAction(2);
const otherPolicyChatAction = makeAction(3);
const adminsRoomAction = makeAction(4);

async function setWorkspaceChat(reportID: string, policyID: string, ownerAccountID: number, action: ReportAction) {
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        ...createRandomReport(Number(reportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
        policyID,
        ownerAccountID,
    });
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {[action.reportActionID]: action});
}

describe('useWorkspaceChatsReportActions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await setWorkspaceChat(MEMBER_CHAT_ID, POLICY_ID, MEMBER_ACCOUNT_ID, memberChatAction);
        await setWorkspaceChat(OTHER_MEMBER_CHAT_ID, POLICY_ID, OTHER_MEMBER_ACCOUNT_ID, otherMemberChatAction);
        await setWorkspaceChat(OTHER_POLICY_CHAT_ID, OTHER_POLICY_ID, MEMBER_ACCOUNT_ID, otherPolicyChatAction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${ADMINS_ROOM_ID}`, {
            ...createRandomReport(Number(ADMINS_ROOM_ID), CONST.REPORT.CHAT_TYPE.POLICY_ADMINS),
            policyID: POLICY_ID,
            ownerAccountID: MEMBER_ACCOUNT_ID,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${ADMINS_ROOM_ID}`, {[adminsRoomAction.reportActionID]: adminsRoomAction});
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('returns the report actions of the workspace chat a member owns on the policy', async () => {
        // Given a member who owns a workspace chat on the policy, a workspace chat on another policy and the policy's admins room
        // When reading the report actions for that member on the policy
        const {result} = renderHook(() => useWorkspaceChatsReportActions(POLICY_ID, [MEMBER_ACCOUNT_ID]));

        // Then only the workspace chat on the policy is returned, because the other reports are not that member's chat with this workspace
        await waitFor(() =>
            expect(result.current).toEqual({
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MEMBER_CHAT_ID}`]: {[memberChatAction.reportActionID]: memberChatAction},
            }),
        );
    });

    it('returns the report actions of every given member', async () => {
        // Given two members who each own a workspace chat on the policy
        // When reading the report actions for both members
        const {result} = renderHook(() => useWorkspaceChatsReportActions(POLICY_ID, [MEMBER_ACCOUNT_ID, OTHER_MEMBER_ACCOUNT_ID]));

        // Then both workspace chats are returned, because several members can be removed at once
        await waitFor(() =>
            expect(result.current).toEqual({
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MEMBER_CHAT_ID}`]: {[memberChatAction.reportActionID]: memberChatAction},
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${OTHER_MEMBER_CHAT_ID}`]: {[otherMemberChatAction.reportActionID]: otherMemberChatAction},
            }),
        );
    });

    it('returns an empty collection when no members are given', async () => {
        // Given workspace chats on the policy
        // When reading the report actions for no members
        const {result} = renderHook(() => useWorkspaceChatsReportActions(POLICY_ID, []));

        // Then nothing is returned, because no member is selected
        await waitFor(() => expect(result.current).toEqual({}));
    });

    it('returns an empty collection when the policy ID is undefined', async () => {
        // Given a member who owns workspace chats
        // When reading the report actions without a policy
        const {result} = renderHook(() => useWorkspaceChatsReportActions(undefined, [MEMBER_ACCOUNT_ID]));

        // Then nothing is returned, because a workspace chat always belongs to a policy
        await waitFor(() => expect(result.current).toEqual({}));
    });

    it('leaves out a workspace chat that has no report actions', async () => {
        // Given a member whose workspace chat has no report actions
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MEMBER_CHAT_ID}`, null);
        await waitForBatchedUpdates();

        // When reading the report actions for that member
        const {result} = renderHook(() => useWorkspaceChatsReportActions(POLICY_ID, [MEMBER_ACCOUNT_ID]));

        // Then nothing is returned, because there are no actions to give back for that chat
        await waitFor(() => expect(result.current).toEqual({}));
    });

    it('returns the new members report actions when the given members change', async () => {
        // Given the report actions read for one member
        const {result, rerender} = renderHook(({accountIDs}: {accountIDs: number[]}) => useWorkspaceChatsReportActions(POLICY_ID, accountIDs), {
            initialProps: {accountIDs: [MEMBER_ACCOUNT_ID]},
        });
        await waitFor(() => expect(Object.keys(result.current ?? {})).toEqual([`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MEMBER_CHAT_ID}`]));

        // When the selection changes to another member
        rerender({accountIDs: [OTHER_MEMBER_ACCOUNT_ID]});

        // Then the other member's workspace chat is returned, because the selection on the members page can change before removal
        await waitFor(() =>
            expect(result.current).toEqual({
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${OTHER_MEMBER_CHAT_ID}`]: {[otherMemberChatAction.reportActionID]: otherMemberChatAction},
            }),
        );
    });

    it('returns a report action added to the workspace chat later', async () => {
        // Given the report actions read for one member
        const {result} = renderHook(() => useWorkspaceChatsReportActions(POLICY_ID, [MEMBER_ACCOUNT_ID]));
        await waitFor(() => expect(Object.keys(result.current ?? {})).toHaveLength(1));

        // When a new report action is added to that member's workspace chat
        const newAction = makeAction(5);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MEMBER_CHAT_ID}`, {[newAction.reportActionID]: newAction});

        // Then the new action is returned too, because an expense report created while the page is open must also be archived
        await waitFor(() => expect(result.current?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MEMBER_CHAT_ID}`]?.[newAction.reportActionID]).toEqual(newAction));
    });
});
