/** The member profile row that shows how many of one tag list's tags the member can use, and opens the picker that sets them */
import DropdownFieldRow from '@components/DropdownFieldRow';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useLocalize from '@hooks/useLocalize';

import Navigation from '@libs/Navigation/Navigation';
import {getCleanedTagName, getCountOfEnabledTagsOfList, getMemberVisibleTagNames, getTagVisibilityFieldKey} from '@libs/PolicyUtils';
import {startSpan} from '@libs/telemetry/activeSpans';

import {clearPolicyMemberTagVisibilityError} from '@userActions/Policy/Tag';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {PolicyEmployee, PolicyTagLists} from '@src/types/onyx';
import KeyboardUtils from '@src/utils/keyboard';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React from 'react';

type MemberTagVisibilityFieldProps = {
    /** ID of the workspace the member belongs to */
    policyID: string;

    /** Login of the member, under which the row's pending state and errors are stored */
    memberLogin: string;

    /** Account ID of the member whose visible tags are counted */
    accountID: number;

    /** The member, whose pending state and errors the row shows */
    member: OnyxEntry<PolicyEmployee>;

    /** The tag list the row is for */
    tagList: ValueOf<PolicyTagLists>;

    /** Whether the workspace's complete tag list is still loading, so the count would be wrong */
    isLoading: boolean;

    /** Whether the current user can change which tags the member can use */
    canEdit: boolean;
};

function MemberTagVisibilityField({policyID, memberLogin, accountID, member, tagList, isLoading, canEdit}: MemberTagVisibilityFieldProps) {
    const {translate} = useLocalize();
    const fieldKey = getTagVisibilityFieldKey(tagList.orderWeight);

    let value = '';
    if (!isLoading) {
        const visibleTagsCount = getMemberVisibleTagNames(tagList, accountID).length;
        value = visibleTagsCount === getCountOfEnabledTagsOfList(tagList.tags) ? translate('workspace.people.allTags') : translate('workspace.people.tagsCount', {count: visibleTagsCount});
    }

    const navigateToTagVisibility = () => {
        startSpan(CONST.TELEMETRY.SPAN_OPEN_MEMBER_TAG_VISIBILITY, {
            name: CONST.TELEMETRY.SPAN_OPEN_MEMBER_TAG_VISIBILITY,
            op: CONST.TELEMETRY.SPAN_OPEN_MEMBER_TAG_VISIBILITY,
        });
        Navigation.navigate(ROUTES.WORKSPACE_MEMBER_DETAILS_TAG_VISIBILITY.getRoute(policyID, accountID, tagList.orderWeight));
    };

    return (
        <OfflineWithFeedback
            pendingAction={member?.pendingFields?.[fieldKey]}
            errors={member?.errorFields?.[fieldKey]}
            onClose={() => clearPolicyMemberTagVisibilityError(policyID, memberLogin, tagList.orderWeight)}
        >
            <DropdownFieldRow
                name={translate('workspace.people.tagVisibility', getCleanedTagName(tagList.name))}
                value={value}
                onPress={() => {
                    KeyboardUtils.dismiss({afterTransition: navigateToTagVisibility});
                }}
                linkRoute={ROUTES.WORKSPACE_MEMBER_DETAILS_TAG_VISIBILITY.getRoute(policyID, accountID, tagList.orderWeight)}
                isInteractive={canEdit}
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.TAG_VISIBILITY}
                testID={`member-tag-visibility-menu-item-${tagList.orderWeight}`}
            />
        </OfflineWithFeedback>
    );
}

export default MemberTagVisibilityField;
