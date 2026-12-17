/**
 * Create menu row that opens the invite flow. It goes straight to the member picker when the person can invite to only one
 * workspace, and asks which workspace first otherwise.
 */
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyxState from '@hooks/useOnyxState';
import usePermissions from '@hooks/usePermissions';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import navigateToInviteMembers from '@libs/Navigation/helpers/navigateToInviteMembers';
import Navigation from '@libs/Navigation/Navigation';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import {createInviteMembersPoliciesSelector} from '@src/selectors/Policy';

import React from 'react';

const ITEM_ID = CONST.FAB_MENU_ITEM_IDS.INVITE_MEMBERS;

function InviteMembersMenuItem() {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['UserPlus']);
    const {isBetaEnabled} = usePermissions();
    const {policyCount, firstPolicyID} = useOnyxState((state) => createInviteMembersPoliciesSelector(state[ONYXKEYS.SESSION]?.email)(state[ONYXKEYS.COLLECTION.POLICY]));

    const inviteMembers = () => {
        if (policyCount === 1 && firstPolicyID) {
            navigateToInviteMembers(firstPolicyID);
            return;
        }
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.INVITE_MEMBERS_WORKSPACE_SELECTION.path));
    };

    return (
        <FABFocusableMenuItem
            sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.INVITE_MEMBERS}
            itemId={ITEM_ID}
            isVisible={isBetaEnabled(CONST.BETAS.FLAT_NAV) && policyCount > 0}
            pressableTestID={CONST.SENTRY_LABEL.FAB_MENU.INVITE_MEMBERS}
            icon={icons.UserPlus}
            title={translate('workspace.invite.members')}
            onPress={inviteMembers}
        />
    );
}

export default InviteMembersMenuItem;
