// Shows a copy of an element that is already on screen, cloned from its DOM node.
import useThemeStyles from '@hooks/useThemeStyles';

import type {ComponentRef} from 'react';

import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

import type AnchorCopyProps from './types';

function AnchorCopy({anchor, width, onReady}: AnchorCopyProps) {
    const styles = useThemeStyles();
    const hostRef = useRef<ComponentRef<typeof View>>(null);

    useEffect(() => {
        // On web a View ref is the DOM element itself.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const host = hostRef.current as unknown as HTMLElement | null;
        if (!host || !(anchor instanceof HTMLElement)) {
            return;
        }
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const clone = anchor.cloneNode(true) as HTMLElement;
        clone.style.width = `${width}px`;
        host.appendChild(clone);
        onReady();

        return () => {
            clone.remove();
        };
    }, [anchor, width, onReady]);

    return (
        <View
            ref={hostRef}
            style={styles.pointerEventsNone}
        />
    );
}

export default AnchorCopy;
