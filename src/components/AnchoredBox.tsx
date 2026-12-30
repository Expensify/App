/**
 * Covers another element's box from inside a different part of the view tree, such as a `PortalHost`. Content with its own
 * offsets then lands where it would sit inside that element.
 */
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode, RefObject} from 'react';

import React, {useLayoutEffect, useState} from 'react';
import {View} from 'react-native';

type Box = {
    top: number;
    left: number;
    width: number;
    height: number;
};

type MeasurableElement = {
    getBoundingClientRect: () => Box;
};

type AnchoredBoxProps = {
    /** The element whose box this box copies */
    anchor: RefObject<MeasurableElement | null | undefined>;

    /** The element this box renders into, which the anchor is measured against */
    hostElement: MeasurableElement;

    /** Whether the box follows the anchor. Pass false while the content shows nothing, so a hidden box measures nothing. */
    shouldFollowAnchor: boolean;

    /** The content placed over the anchor */
    children: ReactNode;
};

function AnchoredBox({anchor, hostElement, shouldFollowAnchor, children}: AnchoredBoxProps) {
    const styles = useThemeStyles();
    const [box, setBox] = useState<Box>();

    // A layout effect places the box before the first paint, also when it starts following again. It then follows the anchor every frame,
    // which covers scrolling, resizing and other elements moving the anchor. A frame in which nothing moved keeps the state, so it renders nothing.
    useLayoutEffect(() => {
        if (!shouldFollowAnchor) {
            return;
        }
        let frameID = 0;
        const followAnchor = () => {
            const anchorRect = anchor.current?.getBoundingClientRect();
            if (anchorRect) {
                const hostRect = hostElement.getBoundingClientRect();
                const top = anchorRect.top - hostRect.top;
                const left = anchorRect.left - hostRect.left;
                const {width, height} = anchorRect;
                setBox((previous) =>
                    previous && previous.top === top && previous.left === left && previous.width === width && previous.height === height ? previous : {top, left, width, height},
                );
            }
            frameID = requestAnimationFrame(followAnchor);
        };
        followAnchor();
        return () => cancelAnimationFrame(frameID);
    }, [anchor, hostElement, shouldFollowAnchor]);

    // Safari often doesn't repaint the area of a removed box, so its content stays visible. In a compositing layer of its own, the painted content goes away with the box.
    return <View style={[styles.pAbsolute, styles.pointerEventsBoxNone, styles.willChangeTransform, box]}>{children}</View>;
}

export default AnchoredBox;
