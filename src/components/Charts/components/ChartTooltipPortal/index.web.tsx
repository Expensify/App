import {useChartTooltipPortal} from '@components/Charts/context/ChartTooltipPortalContext';

import type ChildrenProps from '@src/types/utils/ChildrenProps';

import ReactDOM from 'react-dom';

/** Renders the chart tooltip into the scoped clipping host when present, or falls back to document.body */
function ChartTooltipPortal({children}: ChildrenProps) {
    const portalContext = useChartTooltipPortal();
    if (portalContext) {
        if (!portalContext.hostElement) {
            return null;
        }
        return ReactDOM.createPortal(children, portalContext.hostElement);
    }

    const body = document.querySelector('body');

    if (!body) {
        return null;
    }

    return ReactDOM.createPortal(children, body);
}

export default ChartTooltipPortal;
