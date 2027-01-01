/**
 * Shows the "Cannot disable category" modal, which blocks disabling categories that some members can't do without and
 * lists those members by email. Used before disabling categories, and when the backend rejects a disable the App's own
 * check couldn't catch.
 */
import {getDecodedCategoryName} from '@libs/CategoryUtils';

import useLocalize from './useLocalize';
import useMembersNeedOptionModal from './useMembersNeedOptionModal';

function useMembersNeedCategoryModal(policyID: string | undefined) {
    const {translate} = useLocalize();
    const {policyMemberAccountIDs, policyMemberAccountIDsByLogin, showMembersNeedOptionModal} = useMembersNeedOptionModal(policyID);

    // isRemovingAccess is for a category's "Visible to" page, where the category stays enabled and only these members lose it.
    const showMembersNeedCategoryModal = (accountIDs: number[], categoryNames: string[], isRemovingAccess = false) => {
        const categoryName = categoryNames.length === 1 ? getDecodedCategoryName(categoryNames.at(0) ?? '') : undefined;
        let title: string;
        if (isRemovingAccess) {
            title = categoryName
                ? translate('workspace.categories.cannotDisableCategoryForMembers.removeAccessTitle', {categoryName})
                : translate('workspace.categories.cannotDisableCategoryForMembers.bulkRemoveAccessTitle');
        } else {
            title = categoryName
                ? translate('workspace.categories.cannotDisableCategoryForMembers.title', {categoryName})
                : translate('workspace.categories.cannotDisableCategoryForMembers.bulkTitle');
        }

        showMembersNeedOptionModal(accountIDs, title, translate('workspace.categories.cannotDisableCategoryForMembers.description', {count: accountIDs.length}));
    };

    return {policyMemberAccountIDs, policyMemberAccountIDsByLogin, showMembersNeedCategoryModal};
}

export default useMembersNeedCategoryModal;
