import CONST from '@src/CONST';

import React from 'react';

import type LottiePlaceholderProps from './types';

/**
 * Holds the animation's place while it can't play, in the same box the web player lays it out in. That player sizes its wrapper from webStyle alone, filling its container
 * unless webStyle says otherwise, so a placeholder sized from style would change the layout around it once the animation plays.
 */
function LottiePlaceholder({webStyle}: LottiePlaceholderProps) {
    return (
        <div
            style={{width: '100%', height: '100%', ...webStyle}}
            data-testid={CONST.LOTTIE_VIEW_TEST_ID}
        />
    );
}

export default LottiePlaceholder;
