import type {Dimensions} from '@src/types/utils/Layout';

import type {ComponentRef, ReactNode} from 'react';
import type {LayoutChangeEvent} from 'react-native';

import React, {useLayoutEffect, useRef} from 'react';
import {View} from 'react-native';

type MeasuredContentProps = {
    shouldMeasure: boolean;

    /** Called before the content is painted */
    onMeasure: (size: Dimensions) => void;

    /** Called after the content is painted, and again when its size changes */
    onLayout: (event: LayoutChangeEvent) => void;

    children: ReactNode;
};

/**
 * Reports the size of a popover's content before the first paint. This can't be done in the popover itself, because its modal
 * mounts the content later, from an effect.
 */
function MeasuredContent({shouldMeasure, onMeasure, onLayout, children}: MeasuredContentProps) {
    const contentRef = useRef<ComponentRef<typeof View>>(null);

    useLayoutEffect(() => {
        if (!shouldMeasure || !contentRef.current) {
            return;
        }
        onMeasure({width: contentRef.current.offsetWidth, height: contentRef.current.offsetHeight});
    }, [shouldMeasure, onMeasure]);

    return (
        <View
            ref={contentRef}
            onLayout={onLayout}
        >
            {children}
        </View>
    );
}

export default MeasuredContent;
