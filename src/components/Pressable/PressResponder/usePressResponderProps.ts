import type PressableProps from '@components/Pressable/GenericPressable/types';

import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {AccessibilityState} from 'react-native';

import {use} from 'react';

import type {SecondaryInteractionHandler} from './PressResponderContext';

import PressResponderContext from './PressResponderContext';

/** `ref` is intentionally not here — pass it to `useResponderRef` so React Compiler can verify ref flow narrowly. */
type ConsumablePressProps = {
    onPress?: PressableProps['onPress'];
    onSecondaryInteraction?: SecondaryInteractionHandler;
    accessibilityState?: AccessibilityState;
    ariaHasPopup?: PressableProps['aria-haspopup'];
    nativeID?: string;
    ariaControls?: PressableProps['aria-controls'];
    sentryLabel?: SentryLabel;
};

/**
 * Chains consumer then responder; publishers gate via `event.defaultPrevented`. The consumer's label wins, and the
 * responder's label covers a consumer that has none.
 */
function usePressResponderProps(consumer: ConsumablePressProps): ConsumablePressProps {
    const responder = use(PressResponderContext);
    if (!responder) {
        return consumer;
    }
    const responderOnPress = responder.onPress;
    const responderOnSecondaryInteraction = responder.onSecondaryInteraction;
    return {
        ...consumer,
        onPress: responderOnPress
            ? (event) => {
                  consumer.onPress?.(event);
                  responderOnPress(event);
              }
            : consumer.onPress,
        onSecondaryInteraction: responderOnSecondaryInteraction
            ? (event) => {
                  consumer.onSecondaryInteraction?.(event);
                  responderOnSecondaryInteraction(event);
              }
            : consumer.onSecondaryInteraction,
        accessibilityState: responder.accessibilityState ? {...consumer.accessibilityState, ...responder.accessibilityState} : consumer.accessibilityState,
        ariaHasPopup: responder.ariaHasPopup ?? consumer.ariaHasPopup,
        nativeID: responder.nativeID ?? consumer.nativeID,
        ariaControls: responder.ariaControls ?? consumer.ariaControls,
        sentryLabel: consumer.sentryLabel ?? responder.sentryLabel,
    };
}

export default usePressResponderProps;
