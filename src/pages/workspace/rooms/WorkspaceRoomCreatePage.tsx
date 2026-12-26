import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';

import {isMobile} from '@libs/Browser';
import type {PlatformStackNavigationProp, PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {RootNavigatorParamList, SettingsNavigatorParamList} from '@libs/Navigation/types';
import {canCreateRoomsOnPolicy} from '@libs/PolicyUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import WorkspaceNewRoomPage from '@pages/workspace/WorkspaceNewRoomPage';

import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import React from 'react';

type WorkspaceRoomCreatePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ROOM_CREATE, string | undefined>;

function WorkspaceRoomCreatePage({route, navigation}: WorkspaceRoomCreatePageProps) {
    const policy = usePolicy(route.params.policyID);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    // On mobile web the inner stack finishes before the root stack slides the right panel into view.
    const panelNavigation = isMobile() ? navigation.getParent(NAVIGATORS.RIGHT_MODAL_NAVIGATOR)?.getParent<PlatformStackNavigationProp<RootNavigatorParamList>>() : undefined;
    const {inputCallbackRef} = useAutoFocusInput(false, true, panelNavigation);
    return (
        <AccessOrNotFoundWrapper
            policyID={route.params.policyID}
            shouldBeBlocked={!canCreateRoomsOnPolicy(policy, session?.email ?? '')}
        >
            <WorkspaceNewRoomPage
                policyID={route.params.policyID}
                roomNameInputRef={panelNavigation ? inputCallbackRef : undefined}
            />
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceRoomCreatePage;
