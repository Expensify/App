import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import isTablet from '@libs/isTablet';
import getNativeTabIconGlyphs from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/getNativeTabIconGlyphs';
import {isNativeTabItemName} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/nativeTabItemUtils';
import type {NativeTabRouteName} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/nativeTabItemUtils';
import getTabBarIcon, {measureTabIcon} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';
import type {TabIconLayout} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';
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

/** How every label is drawn into its icon, so the icons are measured as they are drawn. */
const TAB_LABEL_STYLE = {fontSize: fontScale.micro, gap: variables.nativeTabIconLabelGap};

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
    const barWidth = 2 * variables.iosNativeTabBarPadding + itemsWidth + (itemCount - 1) * variables.iosNativeTabBarLandscapeItemSpacing;
    // Items too wide for the window leave the bar the room it has in portrait.
    return Math.max(variables.iosNativeTabBarEdgeInset, (windowWidth - barWidth) / 2);
};

/**
 * The widest icon every item can have when the items share out the given width, each counted at least as the given
 * minimum. Icons narrower than their share keep their width and leave the rest to the others, so only the widest icons
 * are narrowed, to one width. Icons that all fit their share need no limit.
 */
function getSharedIconMaxWidth(iconWidths: number[], minIconWidth: number, iconsWidth: number): number | undefined {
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

/**
 * The widest icon an item can have without the selected pill reaching over the icon next to it.
 *
 * The landscape bar grows with its items up to the window, with the space UIKit adds around each icon.
 *
 * In portrait, a bar as wide as it gets gives all its items one width, its widest icon plus the item padding, and lets
 * them overlap when they don't fit. The pill spans its whole item, so the icons stay clear of it while the overlap is no
 * more than half the item padding.
 *
 * A narrower portrait bar gives each item its icon, at least the min icon width, plus space it shares out evenly, and
 * the items overlap by the max overlap. The icons stay clear of the pills on both sides while that space is at least
 * the overlap on each side.
 */
function getIconMaxWidth(iconWidths: number[], windowWidth: number, isInline: boolean): number | undefined {
    const itemCount = iconWidths.length;
    const availableWidth = windowWidth - 2 * variables.iosNativeTabBarEdgeInset;
    if (isInline) {
        const contentWidth = availableWidth - 2 * variables.iosNativeTabBarPadding - (itemCount - 1) * variables.iosNativeTabBarLandscapeItemSpacing;
        return getSharedIconMaxWidth(iconWidths, 0, contentWidth - itemCount * variables.iosNativeTabBarLandscapeItemPadding);
    }
    const contentWidth = Math.min(availableWidth, variables.iosNativeTabBarMaxWidth) - 2 * variables.iosNativeTabBarPadding;
    if (availableWidth >= variables.iosNativeTabBarMaxWidth) {
        const itemPadding = variables.iosNativeTabBarItemPadding;
        return (contentWidth + ((itemCount - 1) * itemPadding) / 2) / itemCount - itemPadding;
    }
    const overlap = variables.iosNativeTabBarMaxItemOverlap;
    return getSharedIconMaxWidth(iconWidths, variables.iosNativeTabBarMinIconWidth, contentWidth + (itemCount - 1) * overlap - 2 * itemCount * overlap);
}

/** The widest label each item can show without the selected pill reaching over the label next to it. Labels that fit get no limit. */
function getTabLabelMaxWidths(tabLabels: Record<string, string>, layout: TabIconLayout, windowWidth: number, isInline: boolean): Record<string, number | undefined> {
    const routeNames = Object.keys(tabLabels);
    const iconSizes = routeNames.map((name) =>
        measureTabIcon(layout, {
            label: {text: tabLabels[name], ...TAB_LABEL_STYLE},
            reservesAccessory: isNativeTabItemName(name) && getNativeTabIconGlyphs(name, undefined, false).reservesAccessory,
        }),
    );
    const sharedIconMaxWidth = getIconMaxWidth(
        iconSizes.map(({iconWidth}) => iconWidth),
        windowWidth,
        isInline,
    );
    if (sharedIconMaxWidth === undefined) {
        return {};
    }
    // An icon is rounded up to whole pixels, so a narrowed one can come out up to a pixel wider.
    const iconMaxWidth = sharedIconMaxWidth - 1 / PixelRatio.get();
    // The glyph, its padding and the More chevron take the same width whatever the label, so a label gives up what its icon has to.
    return Object.fromEntries(
        routeNames.map((name, index) => {
            const {iconWidth, labelWidth} = iconSizes[index];
            return [name, iconWidth > iconMaxWidth ? labelWidth - (iconWidth - iconMaxWidth) : undefined];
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
function useNativeTabBarOptions({shouldShowNativeTabBar, isTabBarVertical, dotColors, tabLabels}: NativeTabBarOptionsParams) {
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
        // Every tab shares one style, so the bar reads the current visibility in the same render that changed it.
        // The background only lands on iOS 18 and below; iOS 26 keeps its own glass material.
        tabBarStyle: {display: shouldShowNativeTabBar ? 'flex' : 'none', backgroundColor: theme.appBG},
        tabBarControllerMode: 'tabBar',
        // The bar stays put while the content scrolls, instead of collapsing the way iOS 26 does by default.
        tabBarMinimizeBehavior: 'none',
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
export {getFloatingButtonsBottom, getTabBarTop, getTabBarHorizontalInset};
