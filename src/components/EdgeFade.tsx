/** A fade into the app's background so content cut off at an edge melts away instead of ending abruptly. */
import useTheme from '@hooks/useTheme';

import React, {useId} from 'react';
import Svg, {Defs, LinearGradient, Rect, Stop} from 'react-native-svg';

type EdgeFadeProps = {
    /** The edge where the fade is fully opaque */
    side: 'left' | 'right' | 'top' | 'bottom';

    /** Where, from the transparent end (0) to the opaque edge (1), the fade turns fully opaque. The rest stays solid. */
    fadeEndOffset?: number;

    /** The color faded into. Defaults to the app's background, for content drawn over a different one, like a highlighted row. */
    color?: string;
};

function EdgeFade({side, fadeEndOffset = 1, color}: EdgeFadeProps) {
    const theme = useTheme();
    const stopColor = color ?? theme.appBG;
    const gradientID = useId();

    return (
        <Svg
            width="100%"
            height="100%"
            pointerEvents="none"
        >
            <Defs>
                <LinearGradient
                    id={gradientID}
                    x1={side === 'left' ? 1 : 0}
                    y1={side === 'top' ? 1 : 0}
                    x2={side === 'right' ? 1 : 0}
                    y2={side === 'bottom' ? 1 : 0}
                >
                    <Stop
                        offset={0}
                        stopColor={stopColor}
                        stopOpacity={0}
                    />
                    <Stop
                        offset={fadeEndOffset}
                        stopColor={stopColor}
                        stopOpacity={1}
                    />
                    <Stop
                        offset={1}
                        stopColor={stopColor}
                        stopOpacity={1}
                    />
                </LinearGradient>
            </Defs>
            <Rect
                width="100%"
                height="100%"
                fill={`url(#${gradientID})`}
            />
        </Svg>
    );
}

export default EdgeFade;
