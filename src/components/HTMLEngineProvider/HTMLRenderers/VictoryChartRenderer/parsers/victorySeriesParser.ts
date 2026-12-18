import {X_KEY} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/constants';
import type {CartesianChartData, ChartPointMetadata, PartialProcessNodeResult, ProcessNodeResult} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/types';
import getChartPointMetadataKey from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/getChartPointMetadataKey';
import getYKey from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/getYKey';
import {parseAttributeAsStringArray} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/parseAttribute';
import parseRawChartData from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/parseRawChartData';
import resolveCategoryIndex from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/resolveCategoryIndex';

import type {TNode} from '@native-html/render';
import type {SkTypeface} from 'react-native-skia';

/**
 * Parse data points from a `<victorybar>` or `<victoryline>` node.
 * Both series types share the same data structure: an array of {x, y} points.
 */
function parseVictorySeriesNode(tnode: TNode, typeface: SkTypeface | null, rootProcessedResult: ProcessNodeResult | null): PartialProcessNodeResult {
    const isHorizontal = rootProcessedResult?.isHorizontal;
    const categories = rootProcessedResult?.categories;
    const points = parseRawChartData(tnode.attributes.data);
    const yKey = getYKey(tnode);
    const data: Record<string, CartesianChartData> = {};
    const pointMetadata: ProcessNodeResult['pointMetadata'] = {};
    const labels = parseAttributeAsStringArray(tnode.attributes.labels);

    for (const [index, point] of points.entries()) {
        const metadata: ChartPointMetadata = {};
        const fallbackLabel = labels?.at(index);
        if (point.label) {
            metadata.label = point.label;
        } else if (fallbackLabel) {
            metadata.label = fallbackLabel;
        }
        if (point.currency) {
            metadata.currency = point.currency;
        }
        if (point.searchQuery) {
            metadata.searchQuery = point.searchQuery;
        }
        if (metadata.label || metadata.searchQuery) {
            pointMetadata[yKey] = {
                ...pointMetadata[yKey],
                [getChartPointMetadataKey(point.x)]: metadata,
            };
        }

        // In horizontal mode, map string categories to their numeric category index so tickValues
        // (which expects numeric indices) can be properly mapped via tickFormat; numeric x values
        // are already usable as-is.
        const x = isHorizontal && typeof point.x === 'string' ? String(resolveCategoryIndex(categories, point.x)) : point.x;
        const y = point.y;

        const chartData: CartesianChartData = {[X_KEY]: x};
        chartData[yKey] = y;
        data[x] = chartData;
    }
    return {data, yKeys: [yKey], pointMetadata};
}

export default parseVictorySeriesNode;
