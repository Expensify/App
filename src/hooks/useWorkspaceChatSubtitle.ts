/**
 * Subtitle of a workspace chat row in the expense flows: who an expense sent to it is submitted to, or "Workspace" when nobody
 * approves it. It reads only the chat's report and policy and the approver's personal details, so a list row can call it itself.
 */
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getSubmitToEmail} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails} from '@src/types/onyx';

import {loginSelector} from '@selectors/PersonalDetails';

import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import usePersonalDetailByLogin from './usePersonalDetailByLogin';
import {usePersonalDetail} from './usePersonalDetails';

const displayNameOrLoginSelector = (personalDetails: PersonalDetails | undefined) => personalDetails?.displayName ?? personalDetails?.login;

function useWorkspaceChatSubtitle(reportID: string | undefined): string {
    const {translate} = useLocalize();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`);
    const [reportDraft] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${getNonEmptyStringOnyxID(reportID)}`);
    const workspaceChat = report ?? reportDraft;
    const [realPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(workspaceChat?.policyID)}`);
    const [policyDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${getNonEmptyStringOnyxID(workspaceChat?.policyID)}`);
    const policy = realPolicy ?? policyDraft;
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [ownerLogin] = usePersonalDetail(workspaceChat?.ownerAccountID, loginSelector);

    const submitToLogin = workspaceChat?.policyID ? getSubmitToEmail(policy, workspaceChat, ownerLogin, rules) : undefined;
    const submitToName = usePersonalDetailByLogin(submitToLogin, displayNameOrLoginSelector);

    return submitToName ? translate('iou.submitsTo', submitToName) : translate('workspace.common.workspace');
}

export default useWorkspaceChatSubtitle;
