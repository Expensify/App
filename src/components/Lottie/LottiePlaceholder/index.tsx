import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import type LottiePlaceholderProps from './types';

/** Holds the animation's place while it can't play, in the same box the native player lays it out in */
function LottiePlaceholder({style}: LottiePlaceholderProps) {
    return (
        <View
            style={style}
            testID={CONST.LOTTIE_VIEW_TEST_ID}
        />
    );
}

export default LottiePlaceholder;
