import type {WithCurrentUserPersonalDetailsProps} from '@components/withCurrentUserPersonalDetails';
import withCurrentUserPersonalDetails from '@components/withCurrentUserPersonalDetails';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';

import Growl from '@libs/Growl';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';

import type {SettingsNavigatorParamList} from '@navigation/types';

import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';

import type {WithPolicyAndFullscreenLoadingProps} from './withPolicyAndFullscreenLoading';

import WorkspaceInviteMessageComponent from './members/WorkspaceInviteMessageComponent';
import withPolicyAndFullscreenLoading from './withPolicyAndFullscreenLoading';

type DynamicWorkspaceInviteMessagePageProps = WithPolicyAndFullscreenLoadingProps &
    WithCurrentUserPersonalDetailsProps &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_INVITE_MESSAGE>;

function DynamicWorkspaceInviteMessagePage({policy, route, currentUserPersonalDetails}: DynamicWorkspaceInviteMessagePageProps) {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_INVITE_MESSAGE.path);
    const {translate} = useLocalize();
    const policyID = route.params.policyID;

    // Started from the Create menu, the invite leaves the person where they were and offers the Members page from the growl
    const closeAndConfirmInvite = (invitedCount: number) => {
        Navigation.dismissModal();
        Growl.success({
            bodyText: translate('workspace.invite.membersInvited', {workspaceName: policy?.name ?? '', count: invitedCount}),
            action: {label: translate('common.view'), onPress: () => Navigation.navigate(ROUTES.WORKSPACE_MEMBERS.getRoute(policyID))},
        });
    };

    return (
        <WorkspaceInviteMessageComponent
            policy={policy}
            policyID={policyID}
            backTo={backPath}
            currentUserPersonalDetails={currentUserPersonalDetails}
            onInviteSent={route.params.isFromCreateMenu === 'true' ? closeAndConfirmInvite : undefined}
        />
    );
}

export default withPolicyAndFullscreenLoading(withCurrentUserPersonalDetails(DynamicWorkspaceInviteMessagePage));
