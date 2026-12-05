import UserAvatar from '@components/Avatar/UserAvatar';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';

import CONST from '@src/CONST';

import React from 'react';

function GmailAvatar() {
    const icons = useMemoizedLazyExpensifyIcons(['GmailSquare']);

    return (
        <UserAvatar
            source={icons.GmailSquare}
            accountID={CONST.DEFAULT_NUMBER_ID}
        />
    );
}

export default GmailAvatar;
