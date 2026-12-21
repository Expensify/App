import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useHasVerticalBar from '@hooks/useHasVerticalBar';

import type {ComponentRef, ForwardedRef} from 'react';
import type {ScrollViewProps as RNScrollViewProps} from 'react-native';

import React from 'react';
// eslint-disable-next-line no-restricted-imports
import {ScrollView as RNScrollView} from 'react-native';

import HorizontalSafeAreaContext from './HorizontalSafeArea/HorizontalSafeAreaContext';
import useHorizontalSafeAreaBleed from './HorizontalSafeArea/useHorizontalSafeAreaBleed';

type ScrollViewProps = RNScrollViewProps & {
    addBottomSafeAreaPadding?: boolean;
    addOfflineIndicatorBottomSafeAreaPadding?: boolean;
    ref?: ForwardedRef<ComponentRef<typeof RNScrollView>>;
};

function ScrollView({
    children,
    style: styleProp,
    contentContainerStyle: contentContainerStyleProp,
    addBottomSafeAreaPadding,
    addOfflineIndicatorBottomSafeAreaPadding,
    scrollIndicatorInsets: scrollIndicatorInsetsProp,
    ref,
    ...props
}: ScrollViewProps) {
    const bottomSafeAreaContentContainerStyle = useBottomSafeSafeAreaPaddingStyle({
        addBottomSafeAreaPadding,
        addOfflineIndicatorBottomSafeAreaPadding,
        style: contentContainerStyleProp,
    });
    const {
        style,
        contentContainerStyle,
        contentPlacement,
        reach,
        scrollIndicatorInsets: bleedScrollIndicatorInsets,
    } = useHorizontalSafeAreaBleed({
        style: styleProp,
        contentContainerStyle: bottomSafeAreaContentContainerStyle,
        horizontal: props.horizontal,
    });
    const hasVerticalBar = useHasVerticalBar();
    // A scroll view that reaches the screen edge keeps its indicators there, clear of what a foldable iPhone's vertical
    // bar holds, like a back button. One with its own side margin ends inside the bar, so its indicators stop at the safe area.
    const indicatorInsetLeft = bleedScrollIndicatorInsets.left < reach.left ? bleedScrollIndicatorInsets.left : 0;
    const indicatorInsetRight = bleedScrollIndicatorInsets.right < reach.right ? bleedScrollIndicatorInsets.right : 0;
    const shouldInsetIndicators = hasVerticalBar && (!!indicatorInsetLeft || !!indicatorInsetRight);
    const scrollIndicatorInsets = shouldInsetIndicators
        ? {
              ...scrollIndicatorInsetsProp,
              left: (scrollIndicatorInsetsProp?.left ?? 0) + indicatorInsetLeft,
              right: (scrollIndicatorInsetsProp?.right ?? 0) + indicatorInsetRight,
          }
        : scrollIndicatorInsetsProp;

    return (
        <HorizontalSafeAreaContext.Provider value={contentPlacement}>
            <RNScrollView
                ref={ref}
                style={style}
                contentContainerStyle={contentContainerStyle}
                scrollIndicatorInsets={scrollIndicatorInsets}
                {...props}
            >
                {children}
            </RNScrollView>
        </HorizontalSafeAreaContext.Provider>
    );
}

export type {ScrollViewProps};

export default ScrollView;
