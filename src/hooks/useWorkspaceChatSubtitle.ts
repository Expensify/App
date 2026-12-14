/**
 * Subtitle of a workspace chat row in the expense flows: who an expense sent to it is submitted to, or "Workspace" when nobody
 * approves it. It reads only the chat's report and policy and the approver's personal details, so a list row can call it itself.
 */
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getSubmitToEmail} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails, Policy, Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {loginSelector} from '@selectors/PersonalDetails';

import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import usePersonalDetailByLogin from './usePersonalDetailByLogin';
import {usePersonalDetail} from './usePersonalDetails';

const displayNameOrLoginSelector = (personalDetails: PersonalDetails | undefined) => personalDetails?.displayName ?? personalDetails?.login;

/** The workspace chat fields that getSubmitToEmail and this hook read */
type WorkspaceChat = Pick<Report, 'reportID' | 'policyID' | 'ownerAccountID' | 'total'>;

/** Only the fields getSubmitToEmail and this hook read, so updates such as new messages don't wake the row */
const workspaceChatSelector = (report: OnyxEntry<Report>): WorkspaceChat | undefined =>
    report && {reportID: report.reportID, policyID: report.policyID, ownerAccountID: report.ownerAccountID, total: report.total};

/**
 * @param expenseAmount - Amount of the expense being created, in cents. Workflows can send reports to a different first approver
 * by report total, so the approver is found for this amount instead of the chat's total when it's given.
 */
function useWorkspaceChatSubtitle(reportID: string | undefined, expenseAmount?: number): string {
    const {translate} = useLocalize();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`, {selector: workspaceChatSelector});
    const [reportDraft] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${getNonEmptyStringOnyxID(reportID)}`, {selector: workspaceChatSelector});
    const chat = report ?? reportDraft;
    const workspaceChat = chat && expenseAmount !== undefined ? {...chat, total: expenseAmount} : chat;
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [ownerLogin] = usePersonalDetail(workspaceChat?.ownerAccountID, loginSelector);

    // The policy is reduced to the approver's login rather than subscribed whole, so unrelated policy updates (and comparing its
    // whole employee list) don't wake the row. undefined means there is no such policy, so a draft is used only when the real one is missing.
    const submitToLoginSelector = (policy: OnyxEntry<Policy>) => (policy && workspaceChat?.policyID ? getSubmitToEmail(policy, workspaceChat, ownerLogin, rules) : undefined);
    const [realPolicySubmitToLogin] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(workspaceChat?.policyID)}`, {selector: submitToLoginSelector});
    const [draftPolicySubmitToLogin] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${getNonEmptyStringOnyxID(workspaceChat?.policyID)}`, {selector: submitToLoginSelector});
    const submitToName = usePersonalDetailByLogin(realPolicySubmitToLogin ?? draftPolicySubmitToLogin, displayNameOrLoginSelector);

    return submitToName ? translate('iou.submitsTo', submitToName) : translate('workspace.common.workspace');
}

export default useWorkspaceChatSubtitle;
