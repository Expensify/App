import SplitNavigatorSidebarResizeHandle from '@components/SplitNavigatorSidebarResizeHandle';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSplitNavigatorSidebarWidth from '@hooks/useSplitNavigatorSidebarWidth';
import useThemeStyles from '@hooks/useThemeStyles';

import {getSplitNavigatorSidebarWidthStyleValue} from '@libs/Navigation/helpers/splitNavigatorSidebarWidth';
import type {PlatformStackNavigationState} from '@libs/Navigation/PlatformStackNavigation/types';

import type {ParamListBase} from '@react-navigation/native';
import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

type SidebarSpacerWrapperProps = {
    children?: ReactNode;

    /** Injected by the split navigator as a NavigationContentWrapper, never passed by hand. When undefined the default sidebar width is used. */
    state?: PlatformStackNavigationState<ParamListBase>;
};

function SidebarSpacerWrapper({children, state}: SidebarSpacerWrapperProps) {
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    // The sidebar screen is the first route in a split navigator, and its width sets the central pane offset.
    const sidebarScreenName = state?.routes.at(0)?.name;
    const {styleParams: sidebarWidthStyleParams} = useSplitNavigatorSidebarWidth(sidebarScreenName);

    return (
        <View style={styles.rootNavigatorContainerStyles(shouldUseNarrowLayout, getSplitNavigatorSidebarWidthStyleValue(sidebarWidthStyleParams))}>
            {children}
            {/* This box starts where the LHN ends, so the handle straddling its left edge sits on the boundary and follows the offset mid-drag. */}
            <SplitNavigatorSidebarResizeHandle sidebarScreenName={sidebarScreenName} />
        </View>
    );
}

export default SidebarSpacerWrapper;
