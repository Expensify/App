import {useChartTooltipPortal} from '@components/Charts/context/ChartTooltipPortalContext';

import type ChildrenProps from '@src/types/utils/ChildrenProps';

import {Portal} from '@gorhom/portal';
import React from 'react';

/** Renders the chart tooltip in the scoped portal host when present, or falls back to the root portal host */
function ChartTooltipPortal({children}: ChildrenProps) {
    const portalContext = useChartTooltipPortal();

    return <Portal hostName={portalContext?.hostName}>{children}</Portal>;
}

export default ChartTooltipPortal;
