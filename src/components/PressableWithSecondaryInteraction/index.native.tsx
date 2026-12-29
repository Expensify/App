import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import usePressResponderProps from '@components/Pressable/PressResponder/usePressResponderProps';
import Text from '@components/Text';

import castToSentryLabel from '@libs/castToSentryLabel';

import type {GestureResponderEvent, TextProps} from 'react-native';

import React from 'react';

import type PressableWithSecondaryInteractionProps from './types';

/** This is a special Pressable that calls onSecondaryInteraction when LongPressed. */
function PressableWithSecondaryInteraction({
    children,
    onSecondaryInteraction: rawOnSecondaryInteraction,
    inline = false,
    needsOffscreenAlphaCompositing = false,
    suppressHighlighting = false,
    activeOpacity = 1,
    preventDefaultContextMenu,
    withoutFocusOnSecondaryInteraction,
    enableLongPressWithHover,
    sentryLabel: rawSentryLabel,
    ref,
    ...rest
}: PressableWithSecondaryInteractionProps) {
    // Forward the a11y slot so it reaches the underlying pressable even when the descendant isn't `<PressableWithFeedback>`.
    const {onSecondaryInteraction, accessibilityState, ariaHasPopup, nativeID, ariaControls, sentryLabel} = usePressResponderProps({
        onSecondaryInteraction: rawOnSecondaryInteraction,
        accessibilityState: rest.accessibilityState,
        ariaHasPopup: rest['aria-haspopup'],
        nativeID: rest.nativeID,
        ariaControls: rest['aria-controls'],
        sentryLabel: rawSentryLabel,
    });

    const executeSecondaryInteraction = (event: GestureResponderEvent) => {
        event.preventDefault();
        onSecondaryInteraction?.(event);
    };

    // Use Text node for inline mode to prevent content overflow.
    if (inline) {
        return (
            <Text
                // The cast hides the press props and the label, since TypeScript can't tie a handler in `rest` to its label.
                // At runtime `rest` still passes any onPress with its label.
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Native inline mode spreads PressableWithFeedback rest props onto Text, whose prop contract differs and pairs press handlers with sentryLabel
                {...(rest as Omit<TextProps, 'onPress' | 'onLongPress' | 'sentryLabel'>)}
                sentryLabel={castToSentryLabel(sentryLabel)}
                onLongPress={onSecondaryInteraction ? executeSecondaryInteraction : undefined}
                suppressHighlighting={suppressHighlighting}
            >
                {typeof children === 'function' ? null : children}
            </Text>
        );
    }

    return (
        <PressableWithFeedback
            sentryLabel={castToSentryLabel(sentryLabel)}
            {...rest}
            accessibilityState={accessibilityState}
            aria-haspopup={ariaHasPopup}
            nativeID={nativeID}
            aria-controls={ariaControls}
            ref={ref}
            onLongPress={onSecondaryInteraction ? executeSecondaryInteraction : undefined}
            needsOffscreenAlphaCompositing={needsOffscreenAlphaCompositing}
            pressDimmingValue={activeOpacity}
        >
            {children}
        </PressableWithFeedback>
    );
}

export default PressableWithSecondaryInteraction;
