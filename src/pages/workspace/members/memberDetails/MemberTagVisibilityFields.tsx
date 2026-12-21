/**
 * The member profile rows for tag visibility, one per tag list whose tags can be restricted per member. It loads the
 * workspace's tags itself, so the profile only loads them when these rows show.
 */
import useLoadPolicyTags from '@hooks/useLoadPolicyTags';
import useOnyx from '@hooks/useOnyx';

import {getTagVisibilityLists} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyEmployee} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import policyTagsVisibilitySelector from '@selectors/PolicyTags';
import React from 'react';

import MemberTagVisibilityField from './MemberTagVisibilityField';

type MemberTagVisibilityFieldsProps = {
    /** ID of the workspace the member belongs to */
    policyID: string;

    /** The workspace, which tells whether its tags are dependent */
    policy: OnyxEntry<Policy>;

    /** Login of the member, under which each row's pending state and errors are stored */
    memberLogin: string;

    /** Account ID of the member whose visible tags are counted */
    accountID: number;

    /** The member, whose pending state and errors the rows show */
    member: OnyxEntry<PolicyEmployee>;

    /** Whether the current user can change which tags the member can use */
    canEdit: boolean;
};

function MemberTagVisibilityFields({policyID, policy, memberLogin, accountID, member, canEdit}: MemberTagVisibilityFieldsProps) {
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {selector: policyTagsVisibilitySelector});
    const {isLoadingCompletePolicyTags} = useLoadPolicyTags(policyID);

    return getTagVisibilityLists(policy, policyTags).map((tagList) => (
        <MemberTagVisibilityField
            key={tagList.orderWeight}
            policyID={policyID}
            memberLogin={memberLogin}
            accountID={accountID}
            member={member}
            tagList={tagList}
            isLoading={isLoadingCompletePolicyTags}
            canEdit={canEdit}
        />
    ));
}

export default MemberTagVisibilityFields;
