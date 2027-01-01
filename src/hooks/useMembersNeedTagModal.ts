/**
 * Shows the "Cannot disable tag" modal, which blocks disabling tags that some members can't do without and lists those
 * members by email. Used before disabling tags, and when the backend rejects a disable the App's own check couldn't
 * catch. Each tag list is checked on its own, so the description names the list the members would have no tags in.
 */
import {getCleanedTagName} from '@libs/PolicyUtils';

import useLocalize from './useLocalize';
import useMembersNeedOptionModal from './useMembersNeedOptionModal';

function useMembersNeedTagModal(policyID: string | undefined) {
    const {translate} = useLocalize();
    const {policyMemberAccountIDs, policyMemberAccountIDsByLogin, showMembersNeedOptionModal} = useMembersNeedOptionModal(policyID);

    // isRemovingAccess is for the tag "Visible to" page that 2.3 adds, where the tag stays enabled and only these members lose it.
    const showMembersNeedTagModal = (accountIDs: number[], tagNames: string[], tagListName: string, isRemovingAccess = false) => {
        const tagName = tagNames.length === 1 ? getCleanedTagName(tagNames.at(0) ?? '') : undefined;
        let title: string;
        if (isRemovingAccess) {
            title = tagName
                ? translate('workspace.tags.cannotDisableTagForMembers.removeAccessTitle', {tagName})
                : translate('workspace.tags.cannotDisableTagForMembers.bulkRemoveAccessTitle');
        } else {
            title = tagName ? translate('workspace.tags.cannotDisableTagForMembers.title', {tagName}) : translate('workspace.tags.cannotDisableTagForMembers.bulkTitle');
        }

        showMembersNeedOptionModal(accountIDs, title, translate('workspace.tags.cannotDisableTagForMembers.description', {count: accountIDs.length, tagListName}));
    };

    return {policyMemberAccountIDs, policyMemberAccountIDsByLogin, showMembersNeedTagModal};
}

export default useMembersNeedTagModal;
