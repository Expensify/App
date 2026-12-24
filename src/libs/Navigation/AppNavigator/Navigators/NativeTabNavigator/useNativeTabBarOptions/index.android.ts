import getTabAccessibilityLabel from '@components/Navigation/NavigationTabBar/getTabAccessibilityLabel';

import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import getNativeTabIconGlyphs from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/getNativeTabIconGlyphs';
import type {NativeTabRouteName} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/nativeTabItemUtils';
import getTabBarIcon from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';
import type {TabIconLayout} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';
import useTabIcons from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useTabIcons';
import type {MoreMenuItemID} from '@libs/Navigation/MoreMenu/MORE_MENU';

import variables from '@styles/variables';

import type {NativeBottomTabNavigationOptions} from '@react-navigation/bottom-tabs/unstable';

import type NativeTabBarOptionsParams from './types';
import type {GetTabBarHorizontalInset} from './types';

/** Material's bar sits above the system gesture inset, so the floating buttons clear both. */
const getFloatingButtonsBottom = (bottomInset: number) => variables.androidNativeTabBarFloatingButtonsBottom + bottomInset;

/** Material's bar always runs along the bottom, as a row of its own height above the system gesture inset. */
const getTabBarTop = (bottomInset: number) => variables.androidNativeTabBarHeight + bottomInset;

/** Material's bar spans the window. */
const getTabBarHorizontalInset: GetTabBarHorizontalInset = () => 0;

/**
 * Material draws each icon in its icon slot, with a label of its own. The status dot is drawn into the icon rather than
 * as a Material badge, because RNScreens paints every badge in the badge color of the selected tab. The More chevron
 * goes at the right edge of the selected pill, clear of the glyph and its dot, and RNScreens widens the slot to the icon.
 */
const TAB_ICON_LAYOUT: TabIconLayout = {
    glyphSize: variables.iconBottomBar,
    iconBoxSize: variables.iconBottomBar,
    direction: 'stacked',
    accessoryPlacement: 'pillEdge',
    pillWidth: variables.androidNativeTabBarActiveIndicatorWidth,
};

function useNativeTabBarOptions({dotColors, tabLabels}: NativeTabBarOptionsParams) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const tabIcons = useTabIcons();

    // The tint only reaches the labels, since the icons arrive already recolored (react-native-screens patch 004).
    const screenOptions: NativeBottomTabNavigationOptions = {
        tabBarActiveTintColor: theme.text,
        tabBarInactiveTintColor: theme.textSupporting,
        tabBarLabelStyle: {fontFamily: styles.textSmall.fontFamily, fontSize: styles.textSmall.fontSize},
        tabBarActiveIndicatorColor: theme.androidTabBarActiveIndicatorBG,
        tabBarLabelVisibilityMode: 'labeled',
        tabBarStyle: {backgroundColor: theme.appBG},
    };

    const getTabOptions = (name: NativeTabRouteName, moreTabItemID?: MoreMenuItemID): NativeBottomTabNavigationOptions => ({
        tabBarLabel: tabLabels[name],
        tabBarIcon: getTabBarIcon(tabIcons, name, TAB_ICON_LAYOUT, (isSelected) => {
            const {name: glyphName, accessoryName, reservesAccessory} = getNativeTabIconGlyphs(name, moreTabItemID, isSelected);
            return {
                name: glyphName,
                color: isSelected ? theme.iconMenu : theme.icon,
                dotColor: dotColors[name],
                // The chevron keeps the inactive color in both states, as in the design.
                accessory: accessoryName ? {name: accessoryName, color: theme.icon} : undefined,
                reservesAccessory,
            };
        }),
        // The status dot is drawn into the icon, so TalkBack reads it from here.
        tabBarAccessibilityLabel: getTabAccessibilityLabel(tabLabels[name], !!dotColors[name], translate),
    });

    return {screenOptions, getTabOptions};
}

export default useNativeTabBarOptions;
export {getFloatingButtonsBottom, getTabBarTop, getTabBarHorizontalInset};
