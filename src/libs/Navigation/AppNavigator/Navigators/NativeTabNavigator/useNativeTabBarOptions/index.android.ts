import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getNativeTabGlyphName} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/nativeTabItemUtils';
import type {NativeTabRouteName} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/nativeTabItemUtils';
import getTabBarIcon from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';
import type {TabIconLayout} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';

import variables from '@styles/variables';

import type {NativeBottomTabNavigationOptions} from '@react-navigation/bottom-tabs/unstable';

import type NativeTabBarOptionsParams from './types';

/** Material's bar sits above the system gesture inset, so the floating buttons clear both. */
const getFloatingButtonsBottom = (bottomInset: number) => variables.androidNativeTabBarFloatingButtonsBottom + bottomInset;

/** Material's bar always runs along the bottom, so it ends where the floating buttons start. */
const getTabBarTop = (bottomInset: number) => getFloatingButtonsBottom(bottomInset);

/**
 * Material draws each icon in its fixed icon slot, with a label of its own. The status dot is drawn into the icon rather
 * than as a Material badge, because RNScreens paints every badge in the badge color of the selected tab.
 */
const TAB_ICON_LAYOUT: TabIconLayout = {
    glyphSize: variables.iconBottomBar,
    iconBoxSize: variables.iconBottomBar,
    direction: 'stacked',
};

function useNativeTabBarOptions({dotColors, tabLabels}: NativeTabBarOptionsParams) {
    const theme = useTheme();
    const styles = useThemeStyles();

    // The tint only reaches the labels, since the icons arrive already recolored (react-native-screens patch 004).
    const screenOptions: NativeBottomTabNavigationOptions = {
        tabBarActiveTintColor: theme.text,
        tabBarInactiveTintColor: theme.textSupporting,
        tabBarLabelStyle: {fontFamily: styles.textSmall.fontFamily, fontSize: styles.textSmall.fontSize},
        tabBarActiveIndicatorColor: theme.androidTabBarActiveIndicatorBG,
        tabBarLabelVisibilityMode: 'labeled',
        tabBarStyle: {backgroundColor: theme.appBG},
    };

    const getTabOptions = (name: NativeTabRouteName): NativeBottomTabNavigationOptions => ({
        tabBarLabel: tabLabels[name],
        tabBarIcon: getTabBarIcon(TAB_ICON_LAYOUT, (isSelected) => ({
            name: getNativeTabGlyphName(name),
            color: isSelected ? theme.iconMenu : theme.icon,
            dotColor: dotColors[name],
        })),
    });

    return {screenOptions, getTabOptions};
}

export default useNativeTabBarOptions;
export {getFloatingButtonsBottom, getTabBarTop};
