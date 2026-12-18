import type {TNode, TRenderEngine} from '@native-html/render';

import React from 'react';

import VictoryChartPie from './VictoryChartPie';

type VictoryChartCategoriesProps = {tnode: TNode; renderEngine: TRenderEngine};

type CategoriesComponent = (props: VictoryChartCategoriesProps) => React.ReactElement | null;

/**
 * Dispatches a chart child node to its categories renderer based on the HTML tag name.
 * To support a new categories type, add its tag name here and create the renderer component.
 */
const CATEGORIES_RENDERERS: Partial<Record<string, CategoriesComponent>> = {
    victorypie: VictoryChartPie,
};

function VictoryChartCategories({tnode, renderEngine}: VictoryChartCategoriesProps) {
    const CategoriesRenderer = CATEGORIES_RENDERERS[tnode.tagName ?? ''];

    if (!CategoriesRenderer) {
        return null;
    }

    return (
        <CategoriesRenderer
            tnode={tnode}
            renderEngine={renderEngine}
        />
    );
}

export default VictoryChartCategories;
