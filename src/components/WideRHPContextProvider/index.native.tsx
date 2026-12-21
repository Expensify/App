import React, {createContext, useContext} from 'react';
// We use Animated for all functionality related to wide RHP to make it easier
// to interact with react-navigation components (e.g., CardContainer, interpolator), which also use Animated.
// eslint-disable-next-line no-restricted-imports
import {Animated} from 'react-native';

import type {RHPWidthHint, WideRHPActionsContextType, WideRHPStateContextType} from './types';

import {defaultWideRHPActionsContextValue, defaultWideRHPStateContextValue} from './default';

const secondOverlayWideRHPProgress = new Animated.Value(0);
const secondOverlayRHPOnWideRHPProgress = new Animated.Value(0);
const secondOverlayRHPOnSuperWideRHPProgress = new Animated.Value(0);
const thirdOverlayProgress = new Animated.Value(0);

const animatedReceiptPaneRHPWidth = new Animated.Value(0);
const animatedWideRHPWidth = new Animated.Value(0);
const animatedSuperWideRHPWidth = new Animated.Value(0);

const expandedRHPProgress = new Animated.Value(0);

const WideRHPStateContext = createContext<WideRHPStateContextType>(defaultWideRHPStateContextValue);
const WideRHPActionsContext = createContext<WideRHPActionsContextType>(defaultWideRHPActionsContextValue);

function WideRHPContextProvider({children}: React.PropsWithChildren) {
    return (
        <WideRHPStateContext.Provider value={defaultWideRHPStateContextValue}>
            <WideRHPActionsContext.Provider value={defaultWideRHPActionsContextValue}>{children}</WideRHPActionsContext.Provider>
        </WideRHPStateContext.Provider>
    );
}

function useWideRHPState() {
    return useContext(WideRHPStateContext);
}

function useWideRHPActions() {
    return useContext(WideRHPActionsContext);
}

// Nothing is displayed wide on native. These only mirror the web exports.
function subscribeToRHPRouteKeys(): () => void {
    return () => {};
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- takes the route key like the web version, since Navigation asks it on every platform
function getRHPRouteWidth(_routeKey: string | undefined): RHPWidthHint | undefined {
    return undefined;
}

function getDisplayedRHPRouteWidth(): RHPWidthHint | undefined {
    return undefined;
}

export default WideRHPContextProvider;
export {
    animatedReceiptPaneRHPWidth,
    animatedSuperWideRHPWidth,
    animatedWideRHPWidth,
    expandedRHPProgress,
    secondOverlayRHPOnSuperWideRHPProgress,
    secondOverlayRHPOnWideRHPProgress,
    secondOverlayWideRHPProgress,
    thirdOverlayProgress,
    useWideRHPState,
    useWideRHPActions,
    WideRHPStateContext,
    subscribeToRHPRouteKeys,
    getRHPRouteWidth,
    getDisplayedRHPRouteWidth,
};
export type {WideRHPStateContextType, WideRHPActionsContextType};
