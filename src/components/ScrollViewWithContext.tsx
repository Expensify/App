import mergeRefs from '@libs/mergeRefs';

import CONST from '@src/CONST';

import type {ComponentRef, ReactNode, RefObject} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {NativeScrollEvent, NativeSyntheticEvent, ScrollView as RNScrollView} from 'react-native';

import React, {createContext, useState} from 'react';

import type {ScrollViewProps} from './ScrollView';

import ScrollView from './ScrollView';

type ScrollContextValue = {
    contentOffsetY: number;
    /** The mounted scroll view. The picker reads `.current` from it, so it is an object ref, set once the scroll view mounts. */
    scrollViewRef?: RefObject<ComponentRef<typeof RNScrollView>>;
};

const ScrollContext = createContext<ScrollContextValue>({
    contentOffsetY: 0,
});

type ScrollViewWithContextProps = Partial<ScrollViewProps> & {
    onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
    children?: ReactNode;
    scrollEventThrottle?: number;
};

/*
 * <ScrollViewWithContext /> is a wrapper around <ScrollView /> that provides a ref to the <ScrollView />.
 * <ScrollViewWithContext /> can be used as a direct replacement for <ScrollView />
 * if it contains one or more <Picker /> / <RNPickerSelect /> components.
 * Using this wrapper will automatically handle scrolling to the picker's <TextInput />
 * when the picker modal is opened
 */
function ScrollViewWithContext({onScroll, scrollEventThrottle, children, ref, ...restProps}: ScrollViewWithContextProps) {
    const [contentOffsetY, setContentOffsetY] = useState(0);
    const [mountedScrollViewRef, setMountedScrollViewRef] = useState<RefObject<ComponentRef<typeof RNScrollView>>>();

    // The caller's ref may be a callback ref, so the context gets its own object ref. A null (unmount) keeps the last value, because the context unmounts with the scroll view.
    const publishScrollView = (scrollView: ComponentRef<typeof RNScrollView> | null) => {
        if (!scrollView) {
            return;
        }
        setMountedScrollViewRef((currentRef) => (currentRef?.current === scrollView ? currentRef : {current: scrollView}));
    };

    const setContextScrollPosition = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (onScroll) {
            onScroll(event);
        }
        setContentOffsetY(event.nativeEvent.contentOffset.y);
    };

    const contextValue = {
        scrollViewRef: mountedScrollViewRef,
        contentOffsetY,
    };

    return (
        <ScrollView
            {...restProps}
            ref={mergeRefs(ref, publishScrollView)}
            onScroll={setContextScrollPosition}
            // It's possible for scrollEventThrottle to be 0, so we must use "||" to fallback to MIN_SMOOTH_SCROLL_EVENT_THROTTLE.
            scrollEventThrottle={scrollEventThrottle || CONST.TIMING.MIN_SMOOTH_SCROLL_EVENT_THROTTLE}
        >
            <ScrollContext.Provider value={contextValue}>{children}</ScrollContext.Provider>
        </ScrollView>
    );
}

export default ScrollViewWithContext;
export {ScrollContext};
export type {ScrollContextValue};
