import type {WideRHPActionsContextType, WideRHPStateContextType} from './types';

const defaultWideRHPStateContextValue: WideRHPStateContextType = {
    wideRHPRouteKeys: [],
    superWideRHPRouteKeys: [],
    shouldRenderSecondaryOverlayForWideRHP: false,
    shouldRenderSecondaryOverlayForRHPOnWideRHP: false,
    shouldRenderSecondaryOverlayForRHPOnSuperWideRHP: false,
    shouldRenderTertiaryOverlay: false,
    isWideRHPFocused: false,
    isSuperWideRHPFocused: false,
    wideRHPCountAboveNarrowRHP: 0,
    wideRHPOnNarrowRHPRouteKey: undefined,
};

const defaultWideRHPActionsContextValue: WideRHPActionsContextType = {
    setRHPWidth: () => {},
    removeRHPRouteKey: () => {},
    markReportRHPWidth: () => {},
};

export {defaultWideRHPStateContextValue, defaultWideRHPActionsContextValue};
