import Tooltip from '@components/Tooltip';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {isMobileSafari} from '@libs/Browser';
import ControlSelection from '@libs/ControlSelection';
import isHTMLElement from '@libs/isHTMLElement';

import type {PanGestureActiveEvent} from 'react-native-gesture-handler';
import type {SharedValue} from 'react-native-reanimated';

import React, {useState} from 'react';
import {View} from 'react-native';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

type SliderProps = {
    /** React-native-reanimated lib handler which executes when the user is panning slider */
    gestureCallbacks: {
        onBegin: () => void;
        onUpdate: (event: PanGestureActiveEvent) => void;
        onFinalize: () => void;
    };

    /** X position of the slider knob */
    sliderValue: SharedValue<number>;
};

// This component can't be written using class since reanimated API uses hooks.
function Slider({sliderValue, gestureCallbacks}: SliderProps) {
    const styles = useThemeStyles();
    const [tooltipIsVisible, setTooltipIsVisible] = useState(true);
    const {translate} = useLocalize();

    // A reanimated memoized style, which tracks
    // a translateX shared value and updates the slider position.
    const rSliderStyle = useAnimatedStyle(() => {
        'worklet';

        return {
            transform: [{translateX: sliderValue.get()}],
        };
    });

    const panGesture = usePanGesture({
        minDistance: 5,
        onBegin: () => {
            scheduleOnRN(setTooltipIsVisible, false);
            gestureCallbacks.onBegin();
        },
        onUpdate: (event) => {
            gestureCallbacks.onUpdate(event);
        },
        onFinalize: () => {
            scheduleOnRN(setTooltipIsVisible, true);
            gestureCallbacks.onFinalize();
        },
    });

    // We're preventing text selection with ControlSelection.blockElement to prevent safari
    // default behaviour of cursor - I-beam cursor on drag. See https://github.com/Expensify/App/issues/13688
    return (
        <View
            ref={(el) => ControlSelection.blockElement(isHTMLElement(el) ? el : null)}
            style={styles.sliderBar}
        >
            <GestureDetector gesture={panGesture}>
                <Animated.View style={[styles.sliderKnob, rSliderStyle]}>
                    {tooltipIsVisible && (
                        <Tooltip
                            text={translate('common.zoom')}
                            shiftVertical={-2}
                        >
                            {/* pointerEventsNone is a workaround to make sure the pan gesture works correctly on mobile safari */}
                            <View style={[styles.sliderKnobTooltipView, isMobileSafari() && styles.pointerEventsNone]} />
                        </Tooltip>
                    )}
                </Animated.View>
            </GestureDetector>
        </View>
    );
}

export default Slider;
