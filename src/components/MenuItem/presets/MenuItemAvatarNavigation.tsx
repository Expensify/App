import UserAvatar from '@components/Avatar/UserAvatar';
import MenuItemContent from '@components/MenuItem/layout/MenuItemContent';
import MenuItemLeading from '@components/MenuItem/layout/MenuItemLeading';
import MenuItemRoot from '@components/MenuItem/layout/MenuItemRoot';
import MenuItemRow from '@components/MenuItem/layout/MenuItemRow';
import MenuItemTrailing from '@components/MenuItem/layout/MenuItemTrailing';
import MenuItemDescription from '@components/MenuItem/leaves/content/MenuItemDescription';
import MenuItemTitle from '@components/MenuItem/leaves/content/MenuItemTitle';
import MenuItemChevron from '@components/MenuItem/leaves/trailing/icons/MenuItemChevron';

import useOnyx from '@hooks/useOnyx';
import useRecordableAccessibilityLabel from '@hooks/useRecordableAccessibilityLabel';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import type {AvatarSource} from '@libs/UserAvatarUtils';

import {callIfAuthenticated} from '@userActions/Session';

import ONYXKEYS from '@src/ONYXKEYS';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';
import type WithTestID from '@src/types/utils/TestID';

import type {GestureResponderEvent} from 'react-native';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';

type MenuItemAvatarNavigationProps = WithRequiredSentryLabel &
    WithTestID &
    ForwardedFSClassProps & {
        /** The title text of the row. Typically the name of whoever the avatar belongs to */
        title: string;

        /** Supporting line under the title — an email, address, or other secondary identifier */
        description: string;

        /** Account ID the avatar belongs to. Used to resolve `avatarSource` when it is a default-avatar URL */
        accountID: number;

        /** Avatar for the leading cell. Falls back to the generic fallback avatar when omitted */
        avatarSource?: AvatarSource;

        /** Function to fire when the row is pressed */
        onPress: (event: GestureResponderEvent | KeyboardEvent) => void | Promise<void>;

        /** Whether the menu item is disabled */
        isDisabled?: boolean;
    };

/**
 * The avatar-navigation MenuItem preset — a tappable row led by a person's avatar, with their name as the title
 * and a secondary identifier below, that navigates.
 */
function MenuItemAvatarNavigation({title, description, accountID, avatarSource, onPress, isDisabled = false, sentryLabel, testID, forwardedFSClass}: MenuItemAvatarNavigationProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    // The label is the person's name and email or address, so a masked row is named from its content instead
    const accessibilityLabel = useRecordableAccessibilityLabel([title, description].join(', '), forwardedFSClass);

    return (
        <MenuItemRoot
            onPress={callIfAuthenticated(onPress, session)}
            isDisabled={isDisabled}
            sentryLabel={sentryLabel}
            testID={testID}
            accessibilityLabel={accessibilityLabel}
            forwardedFSClass={forwardedFSClass}
        >
            <MenuItemRow>
                <MenuItemLeading>
                    <UserAvatar
                        source={avatarSource}
                        accountID={accountID}
                    />
                </MenuItemLeading>
                <MenuItemContent>
                    <MenuItemTitle forwardedFSClass={forwardedFSClass}>{title}</MenuItemTitle>
                    <MenuItemDescription forwardedFSClass={forwardedFSClass}>{description}</MenuItemDescription>
                </MenuItemContent>
                <MenuItemTrailing>
                    <MenuItemChevron />
                </MenuItemTrailing>
            </MenuItemRow>
        </MenuItemRoot>
    );
}

export default MenuItemAvatarNavigation;
