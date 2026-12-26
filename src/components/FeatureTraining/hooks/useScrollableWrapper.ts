import ScrollView from '@components/ScrollView';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useKeyboardState from '@hooks/useKeyboardState';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports -- type-only import from react-native
import type {LayoutChangeEvent, ScrollView as RNScrollView, StyleProp, ViewStyle} from 'react-native';

import {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import useHasFixedWidth from './useHasFixedWidth';

type UseScrollableWrapperOptions = {
    shouldUseScrollView?: boolean;
    width?: number;

    /** Whether the parent modal runs in edge-to-edge mode and leaves the bottom safe area inset to the content */
    enableEdgeToEdgeBottomSafeAreaPadding: boolean;
};

function useScrollableWrapper({shouldUseScrollView: shouldUseScrollViewProp = false, width, enableEdgeToEdgeBottomSafeAreaPadding}: UseScrollableWrapperOptions) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {isInLandscapeMode} = useResponsiveLayout();
    const hasFixedWidth = useHasFixedWidth();
    const {windowHeight} = useWindowDimensions();
    const {isKeyboardActive} = useKeyboardState();

    const shouldUseScrollView = shouldUseScrollViewProp || isInLandscapeMode;

    // A bottom docked modal reaches the bottom edge of the window as a sheet and as a card, so both need the inset. A centered modal doesn't.
    // Drop the inset while the keyboard is up, otherwise a gap appears above it.
    const shouldAddBottomSafeAreaPadding = (enableEdgeToEdgeBottomSafeAreaPadding || !hasFixedWidth) && !isKeyboardActive;
    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({
        addBottomSafeAreaPadding: enableEdgeToEdgeBottomSafeAreaPadding && !shouldUseScrollView && shouldAddBottomSafeAreaPadding,
        addOfflineIndicatorBottomSafeAreaPadding: false,
    });

    const scrollViewRef = useRef<ComponentRef<typeof RNScrollView>>(null);
    const [containerHeight, setContainerHeight] = useState(0);
    const [contentHeight, setContentHeight] = useState(0);

    useEffect(() => {
        if (contentHeight <= containerHeight || hasFixedWidth || !shouldUseScrollView) {
            return;
        }
        scrollViewRef.current?.scrollToEnd({animated: false});
    }, [contentHeight, containerHeight, hasFixedWidth, shouldUseScrollView]);

    const Wrapper = shouldUseScrollView ? ScrollView : View;
    const wrapperStyles = shouldUseScrollView ? StyleUtils.getScrollableFeatureTrainingModalStyles() : ({} as {style?: StyleProp<ViewStyle>; containerStyle?: StyleProp<ViewStyle>});

    const style: StyleProp<ViewStyle> = [
        hasFixedWidth && width !== undefined && StyleUtils.getWidthStyle(width),
        wrapperStyles.style,
        isInLandscapeMode ? {maxHeight: windowHeight * CONST.MODAL_MAX_HEIGHT_TO_WINDOW_HEIGHT_RATIO_LANDSCAPE_MODE} : styles.mh100,
        bottomSafeAreaPaddingStyle,
        // A ScrollView grows by default, which on native stretches a card that wraps the content to the window's full height.
        hasFixedWidth && styles.flexGrow0,
    ];

    const onLayout = shouldUseScrollView ? (e: LayoutChangeEvent) => setContainerHeight(e.nativeEvent.layout.height) : undefined;
    const onContentSizeChange = shouldUseScrollView ? (_w: number, h: number) => setContentHeight(h) : undefined;

    return {
        Wrapper,
        wrapperProps: {
            scrollsToTop: false,
            style,
            contentContainerStyle: wrapperStyles.containerStyle,
            keyboardShouldPersistTaps: shouldUseScrollView ? ('handled' as const) : undefined,
            addBottomSafeAreaPadding: shouldUseScrollView ? shouldAddBottomSafeAreaPadding : undefined,
            addOfflineIndicatorBottomSafeAreaPadding: shouldUseScrollView ? false : undefined,
            ref: shouldUseScrollView ? scrollViewRef : undefined,
            onLayout,
            onContentSizeChange,
            fsClass: CONST.FULLSTORY.CLASS.UNMASK,
        },
        setContainerHeight,
        setContentHeight,
        shouldUseScrollView,
        isInLandscapeMode,
    };
}

export default useScrollableWrapper;
