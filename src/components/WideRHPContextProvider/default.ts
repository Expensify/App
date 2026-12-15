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
};

const defaultWideRHPActionsContextValue: WideRHPActionsContextType = {
    setRHPWidth: () => {},
    removeRHPRouteKey: () => {},
    markReportRHPWidth: () => {},
    getRHPScreenCountToClose: () => 0,
};

export {defaultWideRHPStateContextValue, defaultWideRHPActionsContextValue};
