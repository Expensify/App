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
        scrollIndicatorInsets: bleedScrollIndicatorInsets,
    } = useHorizontalSafeAreaBleed({
        style: styleProp,
        contentContainerStyle: bottomSafeAreaContentContainerStyle,
        horizontal: props.horizontal,
    });
    const hasVerticalBar = useHasVerticalBar();
    // UIKit keeps the indicators at the scroll view's own edge, also where it reaches into the safe area. A foldable
    // iPhone's vertical bar always holds something there, like a back button, so the indicators stop at the safe area.
    const shouldInsetIndicators = hasVerticalBar && (!!bleedScrollIndicatorInsets.left || !!bleedScrollIndicatorInsets.right);
    const scrollIndicatorInsets = shouldInsetIndicators
        ? {
              ...scrollIndicatorInsetsProp,
              left: (scrollIndicatorInsetsProp?.left ?? 0) + bleedScrollIndicatorInsets.left,
              right: (scrollIndicatorInsetsProp?.right ?? 0) + bleedScrollIndicatorInsets.right,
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
