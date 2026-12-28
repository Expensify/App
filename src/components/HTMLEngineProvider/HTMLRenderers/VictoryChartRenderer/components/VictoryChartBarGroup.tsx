import BAR_INNER_PADDING from '@components/Charts/barChartConstants';
import VictoryTheme from '@components/Charts/VictoryTheme';
import {useVictoryChartRenderArgs} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/context/VictoryChartRenderArgsContext';
import getYKey from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/getYKey';
import {parseAttributeAsNumber} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/parseAttribute';
import parseCornerRadius from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/parseCornerRadius';
import parseOffset from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/parseOffset';
import parseStyles from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/parseStyles';
import scalePixels from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/scalePixels';

import type {TNode} from '@native-html/render';

import React from 'react';
import {BarGroup, HorizontalBarGroup} from 'victory-native';

type VictoryChartBarGroupProps = {
    tnode: TNode;
    isHorizontal?: boolean;
};

function VictoryChartBarGroup({tnode, isHorizontal}: VictoryChartBarGroupProps) {
    const {points, chartBounds, pixelScale} = useVictoryChartRenderArgs();
    const barChildren = tnode.children.filter((child) => child.tagName === 'victorybar').reverse();
    const firstBarChild = barChildren.at(0);

    if (!firstBarChild) {
        return null;
    }

    const BarGroupComponent = isHorizontal ? HorizontalBarGroup : BarGroup;
    const roundedCorners = parseCornerRadius(firstBarChild?.attributes?.cornerradius ?? '', isHorizontal ?? false, pixelScale);
    const rawBarWidth = parseAttributeAsNumber(firstBarChild.attributes.barwidth);
    const barWidth = scalePixels(rawBarWidth, pixelScale);
    const betweenGroupPadding = barWidth
        ? parseOffset(tnode.attributes.offset, chartBounds, barChildren.length, barWidth, points[getYKey(firstBarChild)].length, isHorizontal ?? false, pixelScale)
        : undefined;

    return (
        <BarGroupComponent
            chartBounds={chartBounds}
            betweenGroupPadding={betweenGroupPadding}
            withinGroupPadding={BAR_INNER_PADDING}
            roundedCorners={roundedCorners}
            barWidth={barWidth}
        >
            {barChildren.map((child) => {
                const yKey = getYKey(child);
                const {nodeStyles} = parseStyles(child);
                return (
                    <BarGroupComponent.Bar
                        key={`${child.tagName ?? 'node'}-${yKey}`}
                        color={nodeStyles.fill ?? VictoryTheme.colors.default}
                        points={points[yKey]}
                    />
                );
            })}
        </BarGroupComponent>
    );
}

VictoryChartBarGroup.displayName = 'VictoryChartBarGroup';

export default VictoryChartBarGroup;
