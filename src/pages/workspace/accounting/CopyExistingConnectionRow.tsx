/** Shared workspace identity layout for accounting connection copy actions. */
import WorkspaceAvatar from '@components/Avatar/WorkspaceAvatar';
import MenuItem from '@components/MenuItem';
import {useSession} from '@components/OnyxListItemProvider';

import type {AvatarSource} from '@libs/UserAvatarUtils';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {PropsWithChildren} from 'react';

import React from 'react';

type CopyExistingConnectionRowProps = PropsWithChildren<{
    policy: Pick<Policy, 'id' | 'name'>;
    source?: AvatarSource;
    description: string;
    onPress: () => void;
    isDisabled: boolean;
}>;

function CopyExistingConnectionRow({policy, source, description, onPress, isDisabled, children}: CopyExistingConnectionRowProps) {
    const session = useSession();

    return (
        <MenuItem.Root
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COPY_EXISTING_CONNECTION}
            onPress={callIfAuthenticated(onPress, session)}
            isDisabled={isDisabled}
        >
            <MenuItem.Row>
                <MenuItem.Leading>
                    <WorkspaceAvatar
                        avatarID={policy.id}
                        name={policy.name ?? ''}
                        source={source}
                        size={CONST.AVATAR_SIZE.DEFAULT}
                    />
                </MenuItem.Leading>
                <MenuItem.Content>
                    <MenuItem.Title>{policy.name ?? ''}</MenuItem.Title>
                    <MenuItem.Description>{description}</MenuItem.Description>
                </MenuItem.Content>
                {!!children && <MenuItem.Trailing>{children}</MenuItem.Trailing>}
            </MenuItem.Row>
        </MenuItem.Root>
    );
}

export default CopyExistingConnectionRow;
