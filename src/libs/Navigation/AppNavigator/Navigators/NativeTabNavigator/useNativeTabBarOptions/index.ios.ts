import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import isTablet from '@libs/isTablet';
import getNativeTabIconGlyphs from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/getNativeTabIconGlyphs';
import {isNativeTabItemName} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/nativeTabItemUtils';
import type {NativeTabRouteName} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/nativeTabItemUtils';
import getTabBarIcon, {measureTabIcon} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';
import type {TabIconLayout, TabIconSize} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';
import type {MoreMenuItemID} from '@libs/Navigation/MoreMenu/MORE_MENU';

import {fontScale} from '@styles/typography';
import variables from '@styles/variables';

import type {NativeBottomTabNavigationOptions} from '@react-navigation/bottom-tabs/unstable';

import {isLiquidGlassAvailable} from 'expo-glass-effect';
import {PixelRatio, Platform} from 'react-native';

import type NativeTabBarOptionsParams from './types';
import type {GetTabBarHorizontalInset} from './types';

const isTabletDevice = isTablet();

/** First iOS version with the liquid glass tab bar. */
const LIQUID_GLASS_IOS_VERSION = 26;

/** Shared by measuring and drawing, so measured icons match drawn ones. */
const TAB_LABEL_STYLE = {fontSize: fontScale.micro, gap: variables.nativeTabIconLabelGap};

/** UITabBar sits above the home indicator inset, so the floating buttons clear both. */
const getFloatingButtonsBottom = (bottomInset: number) => variables.iosNativeTabBarFloatingButtonsBottom + bottomInset;

/**
 * How far above the bottom edge the bar ends. A bar laid out as a column sits beside the screens, so only the home
 * indicator inset is under the content then.
 */
const getTabBarTop = (bottomInset: number, isTabBarVertical = false) => (isTabBarVertical ? bottomInset : getFloatingButtonsBottom(bottomInset));

/** Width of the liquid glass bar of a phone in landscape, which is only as wide as its items. UIKit sizes each of those items to its icon, which carries the label. Undefined for every other bar, which spans the window. */
function getLandscapeLiquidGlassBarWidth({isInLandscapeMode, isTabBarVertical, itemIconWidths}: Parameters<GetTabBarHorizontalInset>[0]): number | undefined {
    const itemCount = itemIconWidths.length;
    if (!isLiquidGlassAvailable() || !isInLandscapeMode || isTabBarVertical || itemCount === 0) {
        return undefined;
    }
    const itemsWidth = itemIconWidths.reduce((width, iconWidth) => width + iconWidth + variables.iosNativeTabBarLandscapeItemPadding, 0);
    return 2 * variables.iosNativeTabBarPadding + itemsWidth + (itemCount - 1) * variables.iosNativeTabBarLandscapeItemSpacing;
}

/** The liquid glass bar of a phone in landscape sits in the middle of the window. */
const getTabBarHorizontalInset: GetTabBarHorizontalInset = (params) => {
    const barWidth = getLandscapeLiquidGlassBarWidth(params);
    if (barWidth === undefined) {
        return variables.iosNativeTabBarEdgeInset;
    }
    // Items too wide for the window leave the bar the room it has in portrait.
    return Math.max(variables.iosNativeTabBarEdgeInset, (params.windowWidth - barWidth) / 2);
};

/**
 * Width of the free strip on each side of the liquid glass bar of a phone in landscape, which is narrower than the
 * window. Zero for every other bar, and when the items leave the bar no narrower than in portrait.
 */
const getTabBarSideGap: GetTabBarHorizontalInset = (params) => {
    const barWidth = getLandscapeLiquidGlassBarWidth(params);
    if (barWidth === undefined) {
        return 0;
    }
    const sideGap = (params.windowWidth - barWidth) / 2;
    return sideGap > variables.iosNativeTabBarEdgeInset ? sideGap : 0;
};

/**
 * Widest icon when the items share out `iconsWidth`, each counted as at least `minIconWidth`. Icons under their share
 * keep their width, so only the widest get narrowed. Undefined when every icon fits.
 */
function getShare(iconWidths: number[], minIconWidth: number, iconsWidth: number): number | undefined {
    let remainingWidth = iconsWidth;
    const sortedIconWidths = [...iconWidths].sort((a, b) => a - b);
    for (const [index, iconWidth] of sortedIconWidths.entries()) {
        const share = remainingWidth / (sortedIconWidths.length - index);
        if (iconWidth > share) {
            return share;
        }
        remainingWidth -= Math.max(iconWidth, minIconWidth);
    }
    return undefined;
}

/** Like getShare, but an icon that can't shrink to the share keeps its minimum width, leaving the rest less to share. */
function getSharedIconMaxWidth(icons: TabIconSize[], minIconWidth: number, iconsWidth: number): number | undefined {
    const share = getShare(
        icons.map(({iconWidth}) => iconWidth),
        minIconWidth,
        iconsWidth,
    );
    if (share === undefined) {
        return undefined;
    }
    const fixedIcons = icons.filter(({minWidth}) => minWidth > share);
    if (fixedIcons.length === 0) {
        return share;
    }
    const fixedWidth = fixedIcons.reduce((width, {minWidth}) => width + Math.max(minWidth, minIconWidth), 0);
    return getSharedIconMaxWidth(
        icons.filter(({minWidth}) => minWidth <= share),
        minIconWidth,
        iconsWidth - fixedWidth,
    );
}

/**
 * Widest icon an item can have before the selected pill covers the next icon. Landscape: the bar grows with its items
 * up to the window. Max-width portrait: equal items, overlapping by at most half the item padding. Narrower portrait:
 * items overlap by the max overlap, so each needs that much spare room on both sides.
 */
function getIconMaxWidth(icons: TabIconSize[], windowWidth: number, isInline: boolean): number | undefined {
    const itemCount = icons.length;
    const availableWidth = windowWidth - 2 * variables.iosNativeTabBarEdgeInset;
    if (isInline) {
        const contentWidth = availableWidth - 2 * variables.iosNativeTabBarPadding - (itemCount - 1) * variables.iosNativeTabBarLandscapeItemSpacing;
        return getSharedIconMaxWidth(icons, 0, contentWidth - itemCount * variables.iosNativeTabBarLandscapeItemPadding);
    }
    const contentWidth = Math.min(availableWidth, variables.iosNativeTabBarMaxWidth) - 2 * variables.iosNativeTabBarPadding;
    if (availableWidth >= variables.iosNativeTabBarMaxWidth) {
        const itemPadding = variables.iosNativeTabBarItemPadding;
        return (contentWidth + ((itemCount - 1) * itemPadding) / 2) / itemCount - itemPadding;
    }
    const overlap = variables.iosNativeTabBarMaxItemOverlap;
    return getSharedIconMaxWidth(icons, variables.iosNativeTabBarMinIconWidth, contentWidth + (itemCount - 1) * overlap - 2 * itemCount * overlap);
}

/** Widest label each item can show before the selected pill covers the next one. Labels that fit get no limit. */
function getTabLabelMaxWidths(tabLabels: Record<string, string>, layout: TabIconLayout, windowWidth: number, isInline: boolean): Record<string, number | undefined> {
    const routeNames = Object.keys(tabLabels);
    const iconSizes = routeNames.map((name) =>
        measureTabIcon(layout, {
            label: {text: tabLabels[name], ...TAB_LABEL_STYLE},
            reservesAccessory: isNativeTabItemName(name) && getNativeTabIconGlyphs(name, undefined, false).reservesAccessory,
        }),
    );
    const sharedIconMaxWidth = getIconMaxWidth(iconSizes, windowWidth, isInline);
    if (sharedIconMaxWidth === undefined) {
        return {};
    }
    // An icon is rounded up to whole pixels, so a narrowed one can come out up to a pixel wider.
    const iconMaxWidth = sharedIconMaxWidth - 1 / PixelRatio.get();
    // Only the label's width varies, so the label absorbs the icon's excess, down to the width the icon keeps without it.
    return Object.fromEntries(
        routeNames.map((name, index) => {
            const {iconWidth, minWidth, labelWidth} = iconSizes[index];
            const targetWidth = Math.max(iconMaxWidth, minWidth);
            return [name, iconWidth > targetWidth ? labelWidth - (iconWidth - targetWidth) : undefined];
        }),
    );
}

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
function useNativeTabBarOptions({isTabBarVertical, dotColors, tabLabels}: NativeTabBarOptionsParams) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {windowWidth} = useWindowDimensions();
    const {isInLandscapeMode} = useResponsiveLayout();
    // Only the iOS 26 bar ignores the title colors, so only it gets the labels drawn into the icons. The classic bar of
    // iOS 18 and below squeezes every tab image into a small slot in landscape, which would shrink a drawn label.
    const shouldDrawLabels = Number.parseInt(String(Platform.Version), 10) >= LIQUID_GLASS_IOS_VERSION;
    // A column has the height for a stacked tab whatever the orientation.
    const isInline = isInLandscapeMode && !isTabBarVertical;
    // The classic bar and the column squeeze an icon widened by the More chevron, so the chevron goes over the glyph's corner there.
    const accessoryPlacement = shouldDrawLabels && !isTabBarVertical ? 'beside' : 'corner';
    const phoneTabIconLayout: TabIconLayout = {...(isInline ? LANDSCAPE_TAB_ICON_LAYOUT : TAB_ICON_LAYOUT), accessoryPlacement};
    const tabIconLayout = isTabletDevice ? IPAD_TAB_ICON_LAYOUT : phoneTabIconLayout;
    // A column is too narrow for the labels and the iPad bar clips them, so both show the icons alone.
    const shouldShowLabels = shouldDrawLabels && !isTabBarVertical && !isTabletDevice;
    const labelMaxWidths: Record<string, number | undefined> = shouldShowLabels ? getTabLabelMaxWidths(tabLabels, tabIconLayout, windowWidth, isInline) : {};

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
        // The background only lands on iOS 18 and below; iOS 26 keeps its own glass material.
        tabBarStyle: {backgroundColor: theme.appBG},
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
                label: shouldShowLabels
                    ? {
                          text: tabLabels[name],
                          color: isSelected ? theme.text : theme.textSupporting,
                          isBold: isSelected,
                          ...TAB_LABEL_STYLE,
                          maxWidth: labelMaxWidths[name],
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
export {getFloatingButtonsBottom, getTabBarTop, getTabBarHorizontalInset, getTabBarSideGap};
