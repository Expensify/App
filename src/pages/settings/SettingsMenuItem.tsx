import MenuItem from '@components/MenuItem';
import SidebarRowBadge from '@components/Navigation/SidebarRow/SidebarRowBadge';
import SidebarRowTitle from '@components/Navigation/SidebarRow/SidebarRowTitle';

import CONST from '@src/CONST';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';

import type {MenuData} from './useInitialSettingsPageMenuData';

type SettingsMenuItemProps = {
    item: MenuData;
    title: string;
    isFocused: boolean;
    onPress: () => void;
    style: StyleProp<ViewStyle>;
};

function SettingsMenuItem({item, title, isFocused, onPress, style}: SettingsMenuItemProps) {
    const hasTrailing = !!item.badgeText || !!item.brickRoadIndicator || !!item.link;

    return (
        <MenuItem.Root
            isFocused={isFocused}
            onPress={onPress}
            linkRoute={item.route}
            role={CONST.ROLE.TAB}
            sentryLabel={item.sentryLabel}
            style={style}
        >
            <MenuItem.Row>
                <MenuItem.Leading>
                    <MenuItem.Icon src={item.icon} />
                </MenuItem.Leading>
                <MenuItem.Content>
                    <SidebarRowTitle>{title}</SidebarRowTitle>
                </MenuItem.Content>
                {hasTrailing && (
                    <MenuItem.Trailing>
                        {!!item.badgeText && (
                            <SidebarRowBadge
                                text={item.badgeText}
                                success={item.isBadgeSuccess}
                                isCondensed={item.isBadgeCondensed}
                            />
                        )}
                        {!!item.brickRoadIndicator && <MenuItem.BrickRoadIndicator status={item.brickRoadIndicator} />}
                        {!!item.link && <MenuItem.ExternalLink link={item.link} />}
                    </MenuItem.Trailing>
                )}
            </MenuItem.Row>
        </MenuItem.Root>
    );
}

export default SettingsMenuItem;
