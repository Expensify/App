/** Lets a scrollable view host chart tooltips inside its clipping boundary so tooltips tuck underneath fixed headers. */
import {createContext, useContext} from 'react';

type ChartTooltipPortalContextValue = {
    /** Native @gorhom/portal host name rendered inside the clipping container */
    hostName: string;

    /** Web DOM container element used as the portal target and coordinate origin; null on native or before mount */
    hostElement: HTMLElement | null;

    /** Width of the scoped clipping container in px, 0 until laid out */
    hostWidth: number;

    /** Height of the scoped clipping container in px, 0 until laid out */
    hostHeight: number;
};

const ChartTooltipPortalContext = createContext<ChartTooltipPortalContextValue | null>(null);

function useChartTooltipPortal() {
    return useContext(ChartTooltipPortalContext);
}

export {ChartTooltipPortalContext, useChartTooltipPortal};
export type {ChartTooltipPortalContextValue};
