import MenuItem from '@components/MenuItem';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';

import {showSupportalPermissionDenied} from '@libs/actions/App';
import {startNewChat} from '@libs/actions/Report';
import {WRITE_COMMANDS} from '@libs/API/types';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';
import FABMenuItemIcon from '@pages/inbox/sidebar/FABPopoverContent/FABMenuItemIcon';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {isSupportalSessionSelector} from '@selectors/Session';
import React from 'react';
import Onyx from 'react-native-onyx';

const ITEM_ID = CONST.FAB_MENU_ITEM_IDS.NEW_CHAT;

function NewChatMenuItem() {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['ChatBubble']);

    const startChat = async (menuHidden?: Promise<void>) => {
        const session = await Onyx.get(ONYXKEYS.SESSION);
        const isSupportalSession = isSupportalSessionSelector(session);
        await menuHidden;
        // Support agents cannot create chats on a user's behalf, so block before the selector opens.
        if (isSupportalSession) {
            showSupportalPermissionDenied({command: WRITE_COMMANDS.OPEN_REPORT});
            return;
        }
        interceptAnonymousUser(startNewChat, session);
    };

    return (
        <FABFocusableMenuItem
            sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.START_CHAT}
            itemId={ITEM_ID}
            testID={CONST.SENTRY_LABEL.FAB_MENU.START_CHAT}
            onPress={startChat}
            shouldPassMenuHidden
        >
            <MenuItem.Leading>
                <FABMenuItemIcon src={icons.ChatBubble} />
            </MenuItem.Leading>
            <MenuItem.Content>
                <MenuItem.Title>{translate('sidebarScreen.fabNewChat')}</MenuItem.Title>
            </MenuItem.Content>
        </FABFocusableMenuItem>
    );
}

export default NewChatMenuItem;
