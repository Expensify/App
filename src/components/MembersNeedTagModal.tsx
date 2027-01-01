import useMembersNeedTagModal from '@hooks/useMembersNeedTagModal';
import useOnyx from '@hooks/useOnyx';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getTagListName} from '@libs/PolicyUtils';

import {clearMembersNeedTagModal} from '@userActions/Policy/Tag';

import ONYXKEYS from '@src/ONYXKEYS';
import type MembersNeedTagModalSignal from '@src/types/onyx/MembersNeedTagModal';

import {useEffect, useEffectEvent} from 'react';

/**
 * Shows the "Cannot disable tag" modal when the backend rejects disabling tags, for example because another admin
 * changed visibility or the App's data was stale. Mounted once, so it shows whichever screen the admin is on.
 */
function MembersNeedTagModal() {
    const [modalSignal] = useOnyx(ONYXKEYS.RAM_ONLY_MEMBERS_NEED_TAG_MODAL);
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(modalSignal?.policyID)}`);
    const {showMembersNeedTagModal} = useMembersNeedTagModal(modalSignal?.policyID);

    // An effect event, so only a new signal shows the modal, not the member list, tags or translations changing while it's open.
    const showModal = useEffectEvent((signal: MembersNeedTagModalSignal) => {
        showMembersNeedTagModal(signal.accountIDs, signal.tagNames, getTagListName(policyTags, signal.tagListIndex), signal.isRemovingAccess);
        clearMembersNeedTagModal();
    });

    useEffect(() => {
        if (!modalSignal) {
            return;
        }
        showModal(modalSignal);
    }, [modalSignal]);

    return null;
}

export default MembersNeedTagModal;
