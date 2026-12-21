import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import isTablet from '@libs/isTablet';
import getNativeTabIconGlyphs from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/getNativeTabIconGlyphs';
import type {NativeTabRouteName} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/nativeTabItemUtils';
import getTabBarIcon from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';
import type {TabIconLayout} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';
import type {MoreMenuItemID} from '@libs/Navigation/MoreMenu/MORE_MENU';

import {fontScale} from '@styles/typography';
import variables from '@styles/variables';

import type {NativeBottomTabNavigationOptions} from '@react-navigation/bottom-tabs/unstable';

import {isLiquidGlassAvailable} from 'expo-glass-effect';
import {Platform} from 'react-native';

import type NativeTabBarOptionsParams from './types';
import type {GetTabBarHorizontalInset, GetTopTabBarFrame} from './types';

const isTabletDevice = isTablet();

const getIOSVersion = () => Number.parseInt(String(Platform.Version), 10);

/** First iOS version with the liquid glass tab bar. */
const LIQUID_GLASS_IOS_VERSION = 26;

/** First iPadOS version that draws the tab bar floating at the top of the window. */
const IPAD_FLOATING_TAB_BAR_IOS_VERSION = 18;

/** UITabBar sits above the home indicator inset, so the floating buttons clear both. */
const getFloatingButtonsBottom = (bottomInset: number) => variables.iosNativeTabBarFloatingButtonsBottom + bottomInset;

/** Distance from the bottom of the window to the top edge of the bar, which the floating buttons rest on. */
const getTabBarTop = getFloatingButtonsBottom;

/**
 * The liquid glass bar of a phone in landscape is only as wide as its items and sits in the middle of the window. UIKit
 * sizes each of those items to its icon, which carries the label. Every other bar spans the window.
 */
const getTabBarHorizontalInset: GetTabBarHorizontalInset = ({windowWidth, isInLandscapeMode, isTabBarVertical, itemIconWidths}) => {
    const itemCount = itemIconWidths.length;
    if (!isLiquidGlassAvailable() || !isInLandscapeMode || isTabBarVertical || itemCount === 0) {
        return variables.iosNativeTabBarEdgeInset;
    }
    const itemsWidth = itemIconWidths.reduce((width, iconWidth) => width + iconWidth + variables.iosNativeTabBarLandscapeItemPadding, 0);
    const barWidth = 2 * variables.iosNativeTabBarLandscapePadding + itemsWidth + (itemCount - 1) * variables.iosNativeTabBarLandscapeItemSpacing;
    // Items too wide for the window leave the bar the room it has in portrait.
    return Math.max(variables.iosNativeTabBarEdgeInset, (windowWidth - barWidth) / 2);
};

/**
 * iPadOS 18 and later draws the bar of an iPad floating at the top of the window, right under the safe area inset, in the
 * middle and only as wide as its items. UIKit gives every item showing an image alone the same width.
 */
const getTopTabBarFrame: GetTopTabBarFrame = ({windowWidth, topInset, itemCount}) => {
    if (!isTabletDevice || getIOSVersion() < IPAD_FLOATING_TAB_BAR_IOS_VERSION || itemCount === 0) {
        return undefined;
    }
    const barWidth = itemCount * variables.iPadFloatingTabBarItemWidth + 2 * variables.iPadFloatingTabBarPadding;
    const sideInset = Math.max(0, (windowWidth - barWidth) / 2);
    return {left: sideInset, right: sideInset, bottom: topInset + variables.iPadFloatingTabBarHeight};
};

const TAB_ICON_LAYOUT: TabIconLayout = {
    glyphSize: variables.iconNativeTabBarIOS,
    iconBoxSize: variables.nativeTabIconBoxIOS,
    direction: 'stacked',
};

/** A phone in landscape gives the bar too little height for a stacked tab, so UIKit lays its own tabs out this way. */
const LANDSCAPE_TAB_ICON_LAYOUT: TabIconLayout = {
    glyphSize: variables.iconNativeTabBarIOSLandscape,
    iconBoxSize: variables.nativeTabIconBoxIOSLandscape,
    direction: 'inline',
    // Only the liquid glass bar draws a selected pill around the icon; the older bar centers the icon without one.
    trailingInset: isLiquidGlassAvailable() ? variables.nativeTabIconTrailingInsetIOSLandscape : undefined,
};

/**
 * The floating bar iPadOS draws at the top shows a tab's image or its title, never both, and clips the image to a 24pt
 * circle, so iPad tabs show a glyph alone, small enough that the circle never cuts its corners or its status dot.
 * The bar scales a wider image down to fit, so the More chevron goes over the glyph's corner and every tab keeps the same size.
 */
const IPAD_TAB_ICON_LAYOUT: TabIconLayout = {
    glyphSize: variables.iconNativeTabBarIPad,
    iconBoxSize: variables.iconNativeTabBarIPad,
    direction: 'inline',
    accessoryPlacement: 'corner',
};

/**
 * iOS 26 never applies the inactive icon color or the title color from `UITabBarItemAppearance`, and paints every badge
 * in the color of the selected tab, so each icon is drawn with its own colors, its status dot and its label. Both
 * selection states are images, because RNScreens rejects a tab whose icon and selectedIcon differ in type.
 */
function useNativeTabBarOptions({shouldShowNativeTabBar, isTabBarVertical, dotColors, tabLabels}: NativeTabBarOptionsParams) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {windowWidth} = useWindowDimensions();
    const {isInLandscapeMode} = useResponsiveLayout();
    // Only the iOS 26 bar ignores the title colors, so only it gets the labels drawn into the icons. The classic bar of
    // iOS 18 and below squeezes every tab image into a small slot in landscape, which would shrink a drawn label.
    const shouldDrawLabels = getIOSVersion() >= LIQUID_GLASS_IOS_VERSION;
    // A column has the height for a stacked tab whatever the orientation.
    const isInline = isInLandscapeMode && !isTabBarVertical;
    // The classic bar and the column squeeze an icon widened by the More chevron, so the chevron goes over the glyph's corner there.
    const accessoryPlacement = shouldDrawLabels && !isTabBarVertical ? 'beside' : 'corner';
    const phoneTabIconLayout: TabIconLayout = {...(isInline ? LANDSCAPE_TAB_ICON_LAYOUT : TAB_ICON_LAYOUT), accessoryPlacement};
    const tabIconLayout = isTabletDevice ? IPAD_TAB_ICON_LAYOUT : phoneTabIconLayout;
    const barItemCount = Object.keys(tabLabels).length;
    const itemWidth = (windowWidth - 2 * variables.iosNativeTabBarHorizontalInset) / barItemCount - variables.iosNativeTabBarLabelInset;
    // In landscape the label shares the item's width with the glyph's box beside it and the space after it.
    const labelMaxWidth = isInline ? itemWidth - tabIconLayout.iconBoxSize - variables.nativeTabIconLabelGap - (tabIconLayout.trailingInset ?? 0) : itemWidth;

    const screenOptions: NativeBottomTabNavigationOptions = {
        ...(shouldDrawLabels
            ? {
                  // The labels are drawn into the icons.
                  tabBarLabel: '',
                  tabBarActiveTintColor: theme.iconMenu,
                  tabBarInactiveTintColor: theme.icon,
              }
            : {
                  // The tint only reaches the labels, since the icons arrive already colored.
                  tabBarActiveTintColor: theme.text,
                  tabBarInactiveTintColor: theme.textSupporting,
                  tabBarLabelStyle: {fontFamily: styles.textSmall.fontFamily, fontWeight: styles.textSmall.fontWeight, fontSize: styles.textSmall.fontSize},
              }),
        // Every tab shares one style, so the bar reads the current visibility in the same render that changed it.
        // The background only lands on iOS 18 and below; iOS 26 keeps its own glass material.
        tabBarStyle: {display: shouldShowNativeTabBar ? 'flex' : 'none', backgroundColor: theme.appBG},
        tabBarControllerMode: 'tabBar',
        // The bar stays put while the content scrolls, instead of collapsing the way iOS 26 does by default.
        tabBarMinimizeBehavior: 'none',
        // Each tab's list sets its own inset adjustment in useTabRootScrollProps. Left on, react-native-screens turns the
        // adjustment on for the first scroll view it finds, which on Inbox is the row of tabs above the list, and UIKit
        // then slides that row sideways whenever it lays the bars out again, like after going back from a chat.
        overrideScrollViewContentInsetAdjustmentBehavior: false,
    };

    const getTabOptions = (name: NativeTabRouteName, moreTabItemID?: MoreMenuItemID): NativeBottomTabNavigationOptions => ({
        ...(!shouldDrawLabels && {tabBarLabel: tabLabels[name]}),
        tabBarIcon: getTabBarIcon(tabIconLayout, (isSelected) => {
            const {name: glyphName, accessoryName, reservesAccessory} = getNativeTabIconGlyphs(name, moreTabItemID, isSelected);
            return {
                name: glyphName,
                color: isSelected ? theme.iconMenu : theme.icon,
                dotColor: dotColors[name],
                // The chevron keeps the inactive color in both states, as in the design.
                accessory: accessoryName ? {name: accessoryName, color: theme.icon} : undefined,
                reservesAccessory,
                // A column is too narrow for the labels and the iPad bar clips them, so both show the icons alone.
                label:
                    shouldDrawLabels && !isTabBarVertical && !isTabletDevice
                        ? {
                              text: tabLabels[name],
                              color: isSelected ? theme.text : theme.textSupporting,
                              isBold: isSelected,
                              fontSize: fontScale.micro,
                              gap: variables.nativeTabIconLabelGap,
                              maxWidth: labelMaxWidth,
                          }
                        : undefined,
            };
        }),
        // On iOS 26 the label is drawn into the icon, so VoiceOver reads it from here.
        tabBarAccessibilityLabel: tabLabels[name],
    });

    return {screenOptions, getTabOptions};
}

export default useNativeTabBarOptions;
export {getFloatingButtonsBottom, getTabBarTop, getTabBarHorizontalInset, getTopTabBarFrame};
