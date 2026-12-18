import type {PartialProcessNodeResult} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/types';
import computeGroupWidth from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/computeGroupWidth';
import {parseAttributeAsNumber} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/parseAttribute';

import type {TNode} from '@native-html/render';

/**
 * Parse `<victorygroup>`node.
 */
function parseVictoryGroupNode(tnode: TNode): PartialProcessNodeResult {
    const barChildren = tnode.children.filter((child) => child.tagName === 'victorybar');
    const firstBarChild = barChildren.at(0);

    if (!firstBarChild) {
        return {};
    }

    const barWidth = parseAttributeAsNumber(firstBarChild.attributes.barwidth) ?? 0;
    const offset = parseAttributeAsNumber(tnode.attributes.offset) ?? 0;
    const barsPerGroup = barChildren.length;
    const groupWidth = computeGroupWidth(barWidth, barsPerGroup, offset);

    return {groupWidth};
}

export default parseVictoryGroupNode;
