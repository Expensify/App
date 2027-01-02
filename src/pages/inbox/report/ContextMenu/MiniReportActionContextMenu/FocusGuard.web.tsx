/** An invisible Tab stop that hands focus on to where the hover menu would be if it rendered inside its row. */
import useThemeStyles from '@hooks/useThemeStyles';

import mergeRefs from '@libs/mergeRefs';

import type {ComponentRef, Ref} from 'react';
import type {KeyDownEvent, NativeSyntheticEvent, TargetedEvent} from 'react-native';

import React from 'react';
import {View} from 'react-native';

const FOCUS_GUARD_DATA_KEY = 'mini-report-action-context-menu-focus-guard';

type FocusGuardProps = {
    /** Called with the element that had focus before the guard */
    onFocus: (from: Element | null) => void;

    /** Called on a key press while focus waits on the guard */
    onKeyDown?: (event: KeyDownEvent) => void;

    /** Receives the guard's DOM element, which marks the row's place in the Tab order */
    ref?: Ref<HTMLElement | null>;
};

function FocusGuard({onFocus, onKeyDown, ref}: FocusGuardProps) {
    const styles = useThemeStyles();
    const attachElement = (node: ComponentRef<typeof View> | null) => {
        mergeRefs(ref)(node instanceof HTMLElement ? node : null);
    };

    return (
        <View
            ref={attachElement}
            focusable
            aria-hidden
            dataSet={{[FOCUS_GUARD_DATA_KEY]: true}}
            style={[styles.pAbsolute, styles.screenReaderOnlyAnchor, styles.pointerEventsNone]}
            onFocus={(event: NativeSyntheticEvent<TargetedEvent>) => {
                const nativeEvent: unknown = event.nativeEvent;
                onFocus(nativeEvent instanceof FocusEvent && nativeEvent.relatedTarget instanceof Element ? nativeEvent.relatedTarget : null);
            }}
            onKeyDown={onKeyDown}
        />
    );
}

export default FocusGuard;
export {FOCUS_GUARD_DATA_KEY};
