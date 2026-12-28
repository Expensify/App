import ScrollView from '@components/ScrollView';

import useKeyboardState from '@hooks/useKeyboardState';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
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
};

function useScrollableWrapper({shouldUseScrollView: shouldUseScrollViewProp = false, width}: UseScrollableWrapperOptions) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {isInLandscapeMode} = useResponsiveLayout();
    const hasFixedWidth = useHasFixedWidth();
    const {windowHeight} = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const {isKeyboardActive} = useKeyboardState();

    const shouldUseScrollView = shouldUseScrollViewProp || isInLandscapeMode;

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
    const wrapperStyles = shouldUseScrollView
        ? StyleUtils.getScrollableFeatureTrainingModalStyles(insets, isKeyboardActive)
        : ({} as {style?: StyleProp<ViewStyle>; containerStyle?: StyleProp<ViewStyle>});

    const style: StyleProp<ViewStyle> = [
        hasFixedWidth && width !== undefined && StyleUtils.getWidthStyle(width),
        wrapperStyles.style,
        isInLandscapeMode ? {maxHeight: windowHeight * CONST.MODAL_MAX_HEIGHT_TO_WINDOW_HEIGHT_RATIO_LANDSCAPE_MODE} : styles.mh100,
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
