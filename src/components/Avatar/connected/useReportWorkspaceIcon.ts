import {useIsOnSearch} from '@components/Search/SearchScopeProvider';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getDefaultWorkspaceAvatar} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type {Icon} from '@src/types/onyx/OnyxCommon';

import {policyAvatarFieldsSelector} from '@selectors/Policy';
import {reportPolicyFieldsSelector} from '@selectors/Report';
// eslint-disable-next-line no-restricted-imports -- Need the original useOnyx for the Search-only live read, see the comment on that subscription below.
import {useOnyx as useOnyxWithoutSnapshots} from 'react-native-onyx';

/** The report fields the workspace icon resolves from when the policy row can't provide them. */
type WorkspaceIconReportFields = Pick<Report, 'policyID' | 'policyAvatar' | 'policyName' | 'oldPolicyName' | 'chatReportID' | 'parentReportID'>;

/**
 * Resolves a report's workspace icon from its policy row, falling back to the policy fields carried on the report and its workspace chat.
 * `name` is narrowed to `string` because the chain below ends in a translated fallback, so callers never have to guard it.
 */
function useReportWorkspaceIcon(report: WorkspaceIconReportFields | undefined): Icon & {name: string} {
    const {translate} = useLocalize();
    // An expense report links its workspace chat via `chatReportID`. `parentReportID` covers shapes that only carry the parent link, which normally points at the same chat.
    const chatReportID = getNonEmptyStringOnyxID(report?.chatReportID) ?? getNonEmptyStringOnyxID(report?.parentReportID);
    const [parentChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {selector: reportPolicyFieldsSelector});
    // The workspace chat's policy wins: a report can carry a stale policyID mid-move while its chat already points at the current one. `_FAKE_` counts as absent.
    const parentChatPolicyID = parentChat?.policyID === CONST.POLICY.ID_FAKE ? undefined : parentChat?.policyID;
    const reportPolicyID = report?.policyID === CONST.POLICY.ID_FAKE ? undefined : report?.policyID;
    const policyID = getNonEmptyStringOnyxID(parentChatPolicyID) ?? getNonEmptyStringOnyxID(reportPolicyID);
    const isOnSearch = useIsOnSearch();
    // Under SearchScopeProvider this serves the search snapshot's copy of the policy, and the live row everywhere else.
    const [scopedPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: policyAvatarFieldsSelector});
    // The snapshot is never patched after the search runs, so on Search the live row is read as well and wins, which is
    // what shows a rename or a newly uploaded avatar. Off Search that would be the same row twice and this hook renders
    // once per LHN avatar, so the second subscription is skipped there.
    const [livePolicy] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.POLICY}${isOnSearch ? policyID : CONST.POLICY.ID_FAKE}`, {selector: policyAvatarFieldsSelector});
    // The snapshot stays as the fallback: it is the only source for a workspace whose row was never loaded locally.
    const policy = livePolicy ?? scopedPolicy;

    // Without a policy row, the chat's carried fields come before the report's, which can hold stale values mid-move. '' (no name) falls through.
    const workspaceName = policy?.name || parentChat?.policyName || parentChat?.oldPolicyName || report?.policyName || report?.oldPolicyName || translate('workspace.common.unavailable');
    // Carried avatars only apply while the policy row is missing entirely. An avatar can be '' (no uploaded avatar), which must fall through
    const avatarURL = policy ? policy.avatarURL : parentChat?.policyAvatar || report?.policyAvatar;

    return {
        id: policyID,
        type: CONST.ICON_TYPE_WORKSPACE,
        name: workspaceName,
        // '' (no uploaded avatar) falls through to the default
        source: avatarURL || getDefaultWorkspaceAvatar(workspaceName),
    };
}

export default useReportWorkspaceIcon;
