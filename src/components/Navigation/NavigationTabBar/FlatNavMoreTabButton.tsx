/**
 * The More tab of the flat nav bar on narrow web, which opens the More menu and closes an open one. While the user is on
 * one of the menu's entries it shows that entry's icon with the More chevron beside it, and the chevron alone otherwise.
 */
import Icon from '@components/Icon';
import {useMoreMenuActions, useMoreMenuState} from '@components/Navigation/MoreMenu/MoreMenuContext';
import {PressableWithFeedback} from '@components/Pressable';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWorkspacesTabIndicatorStatus from '@hooks/useWorkspacesTabIndicatorStatus';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import getMoreMenuItemIconName from '@libs/Navigation/MoreMenu/getMoreMenuItemIconName';
import type {MoreMenuItemID} from '@libs/Navigation/MoreMenu/MORE_MENU';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';
import {View} from 'react-native';

import getTabAccessibilityLabel from './getTabAccessibilityLabel';
import TabBarItemIcon from './TabBarItemIcon';
import TabBarItemLayout from './TabBarItemLayout';

type FlatNavMoreTabButtonProps = {
    isSelected: boolean;

    /** The More menu entry the user is on, from getMoreTabItemID */
    moreTabItemID: MoreMenuItemID | undefined;

    /** The focused route of the tab navigator, which the menu is opened over */
    focusedTabRouteName: string | undefined;
};

function FlatNavMoreTabButton({isSelected, moreTabItemID, focusedTabRouteName}: FlatNavMoreTabButtonProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isInLandscapeMode} = useResponsiveLayout();
    const entryIconName = isSelected && moreTabItemID ? getMoreMenuItemIconName(moreTabItemID) : undefined;
    const expensifyIcons = useMemoizedLazyExpensifyIcons(entryIconName ? ['CaretUpDown', entryIconName] : ['CaretUpDown']);
    const {indicatorColor, status} = useWorkspacesTabIndicatorStatus();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {moreMenuState} = useMoreMenuState();
    const {openMoreMenu, closeMoreMenu} = useMoreMenuActions();
    const label = translate('common.more');
    const entryIcon = entryIconName ? expensifyIcons[entryIconName] : undefined;

    return (
        <PressableWithFeedback
            onPress={() => interceptAnonymousUser(() => (moreMenuState === 'open' ? closeMoreMenu() : openMoreMenu(focusedTabRouteName)), session)}
            role={CONST.ROLE.TAB}
            accessibilityLabel={getTabAccessibilityLabel(label, !!status, translate)}
            accessibilityState={{selected: isSelected, expanded: moreMenuState === 'open'}}
            wrapperStyle={styles.navigationTabBarSlot}
            style={styles.navigationTabBarItem}
            sentryLabel={CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE}
        >
            <TabBarItemLayout
                icon={
                    <View style={[styles.flexRow, styles.alignItemsCenter]}>
                        {/* Where the glyph sits over the label, the chevron's room is kept on both sides even without an entry, so the glyph
                            stays centered and the other tabs do not shift when the entry comes and goes. Beside the label it would only
                            widen the gap. */}
                        {!isInLandscapeMode && <View style={styles.navigationTabBarIconAccessory} />}
                        <TabBarItemIcon
                            icon={entryIcon ?? expensifyIcons.CaretUpDown}
                            isSelected={isSelected}
                            statusIndicatorColor={status ? indicatorColor : undefined}
                        />
                        {(!isInLandscapeMode || !!entryIcon) && (
                            <View style={styles.navigationTabBarIconAccessory}>
                                {!!entryIcon && (
                                    <Icon
                                        src={expensifyIcons.CaretUpDown}
                                        fill={theme.icon}
                                        width={variables.floatingTabBarIconAccessorySize}
                                        height={variables.floatingTabBarIconAccessorySize}
                                    />
                                )}
                            </View>
                        )}
                    </View>
                }
                label={label}
                isSelected={isSelected}
                numberOfLines={1}
            />
        </PressableWithFeedback>
    );
}

export default FlatNavMoreTabButton;
