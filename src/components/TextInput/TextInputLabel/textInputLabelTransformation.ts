import {ACTIVE_LABEL_SCALE} from '@components/TextInput/styleConst';

import variables from '@styles/variables';

import type {TextStyle} from 'react-native';
import type {SharedValue} from 'react-native-reanimated';

import {interpolate} from 'react-native-reanimated';

/**
 * The floating label transformation of a text input, kept as a standalone worklet so that the label's animated styles capture only
 * this function. If they reached it through the theme styles object, each animated style would capture the whole style sheet, and the
 * UI thread would rebuild that object for every label it mounts.
 */
const FONT_SIZE_LABEL = variables.fontSizeLabel;

/** Moves and resizes the floating label of a text input. */
function textInputLabelTransformation(translateY: SharedValue<number>, scale: SharedValue<number>, isForTextComponent?: boolean) {
    'worklet';

    if (isForTextComponent) {
        return {
            fontSize: interpolate(scale.get(), [0, ACTIVE_LABEL_SCALE], [0, FONT_SIZE_LABEL]),
        } satisfies TextStyle;
    }

    return {
        transform: [{translateY: translateY.get()}],
        fontSize: interpolate(scale.get(), [0, ACTIVE_LABEL_SCALE], [0, FONT_SIZE_LABEL]),
    } satisfies TextStyle;
}

export default textInputLabelTransformation;
