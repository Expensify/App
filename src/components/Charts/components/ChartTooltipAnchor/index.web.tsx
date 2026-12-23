import {useChartTooltipPortal} from '@components/Charts/context/ChartTooltipPortalContext';

import useThemeStyles from '@hooks/useThemeStyles';

import {BoundsObserver} from '@react-ng/bounds-observer';
import React from 'react';
import {View} from 'react-native';

import type ChartTooltipAnchorProps from './types';

/** Zero-size view pinned to the chart's top-left corner, which reports where the chart sits in the tooltip's portal layer while the page scrolls or resizes */
function ChartTooltipAnchor({isShown, onOriginChange}: ChartTooltipAnchorProps) {
    const styles = useThemeStyles();
    const portalContext = useChartTooltipPortal();

    return (
        <BoundsObserver
            enabled={isShown && (!portalContext || !!portalContext.hostElement)}
            onBoundsChange={(bounds) => {
                if (portalContext) {
                    const hostRect = portalContext.hostElement?.getBoundingClientRect();
                    if (!hostRect) {
                        return;
                    }
                    onOriginChange(bounds.x - hostRect.x, bounds.y - hostRect.y, bounds.x, bounds.y);
                    return;
                }
                onOriginChange(bounds.x, bounds.y, bounds.x, bounds.y);
            }}
        >
            <View
                style={styles.chartTooltipOrigin}
                pointerEvents="none"
            />
        </BoundsObserver>
    );
}

export default ChartTooltipAnchor;
