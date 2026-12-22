import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';

import TabBarDebugBannerHeightContext from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/TabBarDebugBannerHeightContext';

import variables from '@styles/variables';

import React, {useContext} from 'react';
import {View} from 'react-native';

import type UseTabRootScreenWrapperProps from './types';

/**
 * Material's bar is drawn over the full-height tab screen, so a narrow tab root screen reserves the bar's row under its
 * content, and the ScreenWrapper adds the gesture inset the bar sits on below it. The debug mode banner is laid over the
 * screen right above the bar, so the row grows by its height.
 */
const useTabRootScreenWrapperProps: UseTabRootScreenWrapperProps = () => {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const StyleUtils = useStyleUtils();
    const debugBannerHeight = useContext(TabBarDebugBannerHeightContext);

    if (!shouldUseNarrowLayout) {
        return {};
    }

    return {bottomContent: <View style={StyleUtils.getHeight(variables.androidNativeTabBarHeight + debugBannerHeight)} />};
};

export default useTabRootScreenWrapperProps;
