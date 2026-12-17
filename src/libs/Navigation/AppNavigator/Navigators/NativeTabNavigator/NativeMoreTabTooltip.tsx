/**
 * The tooltip over the More item of the flat nav native bar. The bar is drawn by UIKit and Material, so the tooltip is
 * anchored to a view laid over the place the bar gives the item.
 */
import EducationalTooltip from '@components/Tooltip/EducationalTooltip';

import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useMoreTabTooltip from '@hooks/useMoreTabTooltip';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import SCREENS from '@src/SCREENS';

import React, {useEffect, useEffectEvent} from 'react';
import {View} from 'react-native';

import type {NativeTabLayoutProps} from './NativeTabLayout';

import isTabHostFullWidth from './isTabHostFullWidth';
import {getTabBarHorizontalInset, getTabBarTop} from './useNativeTabBarOptions';

function NativeMoreTabTooltip({state, descriptors}: Pick<NativeTabLayoutProps, 'state' | 'descriptors'>) {
    const styles = useThemeStyles();
    const {bottom: bottomInset, left: leftInset, right: rightInset} = useSafeAreaInsets();
    const {windowWidth} = useWindowDimensions();
    const {isInLandscapeMode} = useResponsiveLayout();
    const hasVerticalBar = useHasVerticalBar();

    const barRoutes = state.routes.filter((route) => !descriptors[route.key]?.options.tabBarItemHidden);
    const moreItemIndex = barRoutes.findIndex((route) => route.name === SCREENS.NATIVE_TAB_ITEM.MORE);
    const moreNavigation = descriptors[barRoutes.at(moreItemIndex)?.key ?? '']?.navigation;
    const activeRoute = state.routes.at(state.index);
    const isTabBarShown = !!activeRoute && descriptors[activeRoute.key]?.options.tabBarStyle?.display !== 'none';

    // The anchor assumes a horizontal bar that gives every item the same width, as the bar of a phone in portrait does.
    // In landscape the liquid glass bar is sized to its items, and a vertical bar lists them in a column.
    const isMoreItemInItsPortraitPlace = isTabBarShown && moreItemIndex !== -1 && !isInLandscapeMode && !hasVerticalBar;
    const {educationalTooltipProps, dismissMoreTabTooltip} = useMoreTabTooltip(isMoreItemInItsPortraitPlace);

    // Opening the More menu shows the user what the tooltip tells about.
    const dismissOnMorePress = useEffectEvent(dismissMoreTabTooltip);
    useEffect(() => moreNavigation?.addListener('tabPress', () => dismissOnMorePress()), [moreNavigation]);

    if (!isMoreItemInItsPortraitPlace) {
        return null;
    }

    // The widths of the icons only size the bar in landscape, where the tooltip does not show.
    const tabBarInset = getTabBarHorizontalInset({windowWidth, isInLandscapeMode, isTabBarVertical: hasVerticalBar, itemIconWidths: []});

    return (
        <View
            style={styles.nativeTabBarItemsRow(
                bottomInset,
                getTabBarTop(bottomInset) - bottomInset,
                tabBarInset + (isTabHostFullWidth ? leftInset : 0),
                tabBarInset + (isTabHostFullWidth ? rightInset : 0),
            )}
            pointerEvents="none"
        >
            <View style={styles.nativeTabBarItemSpacer(moreItemIndex)} />
            <EducationalTooltip {...educationalTooltipProps}>
                <View
                    style={styles.flex1}
                    // An empty view is flattened out of the native tree, and then it cannot be measured.
                    collapsable={false}
                    testID="NativeMoreTabTooltipAnchor"
                />
            </EducationalTooltip>
            <View style={styles.nativeTabBarItemSpacer(barRoutes.length - moreItemIndex - 1)} />
        </View>
    );
}

export default NativeMoreTabTooltip;
