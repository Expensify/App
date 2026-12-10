/** Exercises the web useResponsiveLayout breakpoint store, resize stability, and fullscreen locking. */
import {act, renderHook} from '@testing-library/react-native';

import ModalContext from '@components/Modal/ModalContext';
import {FullScreenActionsContext, FullScreenStateContext} from '@components/VideoPlayerContexts/FullScreenContextProvider';
import type {FullScreenActionsContextType, FullScreenStateContextType, ResponsiveLayoutProperties} from '@components/VideoPlayerContexts/FullScreenContextProvider/types';

import type * as ResponsiveLayoutModule from '@hooks/useResponsiveLayout/index';

import CONST from '@src/CONST';

import type {PropsWithChildren} from 'react';
import type {DisplayMetrics, EventSubscription} from 'react-native';

import React from 'react';
import {Dimensions} from 'react-native';

import createMock from '../utils/createMock';
import {callDimensionsChangeHandler} from '../utils/ReactNativeMockUtils';

let mockIsMobile = false;
let mockIsMobileWebKit = false;
let mockIsInLandscapeMode = false;

jest.mock('@libs/Browser', () => ({
    isMobile: () => mockIsMobile,
    isMobileWebKit: () => mockIsMobileWebKit,
}));

jest.mock('@libs/isInLandscapeMode', () => ({
    __esModule: true,
    default: () => mockIsInLandscapeMode,
}));

const useResponsiveLayout = jest.requireActual<typeof ResponsiveLayoutModule>('@hooks/useResponsiveLayout/index.ts').default;

type DimensionsChangeHandler = Parameters<typeof Dimensions.addEventListener>[1];

const RIGHT_DOCKED_MODAL_CONTEXT = {activeModalType: CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED, default: false};

function createFullscreenContexts(isFullScreen: boolean) {
    const state: FullScreenStateContextType = {
        isFullScreen,
        isFullScreenRef: {current: isFullScreen},
        lockedWindowDimensionsRef: {current: null},
    };
    const lock = jest.fn<void, [ResponsiveLayoutProperties]>((dimensions) => {
        state.lockedWindowDimensionsRef.current = dimensions;
    });
    const unlock = jest.fn<void, []>(() => {
        state.lockedWindowDimensionsRef.current = null;
    });
    const actions: FullScreenActionsContextType = {
        lockWindowDimensions: lock,
        unlockWindowDimensions: unlock,
        setIsFullScreen: jest.fn<void, [boolean]>(),
    };
    function Wrapper({children}: PropsWithChildren) {
        return (
            <FullScreenStateContext.Provider value={state}>
                <FullScreenActionsContext.Provider value={actions}>{children}</FullScreenActionsContext.Provider>
            </FullScreenStateContext.Provider>
        );
    }
    return {state, lock, unlock, Wrapper};
}

function RightDockedWrapper({children}: PropsWithChildren) {
    return <ModalContext.Provider value={RIGHT_DOCKED_MODAL_CONTEXT}>{children}</ModalContext.Provider>;
}

describe('useResponsiveLayout (web)', () => {
    let currentWindow: DisplayMetrics;
    let currentScreen: DisplayMetrics;
    let changeHandlers: Set<DimensionsChangeHandler>;
    let addEventListenerSpy: jest.SpyInstance;
    let removeListenerMocks: jest.Mock[];

    function emitResize(nextWindow: Partial<DisplayMetrics>, nextScreen?: Partial<DisplayMetrics>) {
        currentWindow = {...currentWindow, ...nextWindow};
        if (nextScreen) {
            currentScreen = {...currentScreen, ...nextScreen};
        }
        act(() => {
            for (const handler of [...changeHandlers]) {
                callDimensionsChangeHandler(handler, {window: currentWindow, screen: currentScreen});
            }
        });
    }

    beforeEach(() => {
        mockIsMobile = false;
        mockIsMobileWebKit = false;
        mockIsInLandscapeMode = false;
        currentWindow = {width: 1440, height: 900, scale: 1, fontScale: 1};
        currentScreen = {width: 1440, height: 900, scale: 1, fontScale: 1};
        changeHandlers = new Set();
        removeListenerMocks = [];

        jest.spyOn(Dimensions, 'get').mockImplementation((dim) => (dim === 'screen' ? currentScreen : currentWindow));
        addEventListenerSpy = jest.spyOn(Dimensions, 'addEventListener').mockImplementation((type, handler) => {
            if (type === 'change') {
                changeHandlers.add(handler);
            }
            const remove = jest.fn(() => {
                changeHandlers.delete(handler);
            });
            removeListenerMocks.push(remove);
            return createMock<EventSubscription>({remove});
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('shares one Dimensions listener across consumers and cleans it up on unmount', () => {
        const first = renderHook(() => useResponsiveLayout());
        const second = renderHook(() => useResponsiveLayout());
        const third = renderHook(() => useResponsiveLayout());

        expect(addEventListenerSpy).toHaveBeenCalledTimes(1);
        expect(changeHandlers.size).toBe(1);

        first.unmount();
        second.unmount();
        expect(removeListenerMocks.at(0)).not.toHaveBeenCalled();

        third.unmount();
        expect(removeListenerMocks.at(0)).toHaveBeenCalledTimes(1);
        expect(changeHandlers.size).toBe(0);
    });

    it('does not re-render on same-breakpoint desktop resizes and updates immediately when crossing a breakpoint', () => {
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount += 1;
            return useResponsiveLayout();
        });

        expect(renderCount).toBe(1);
        expect(result.current.isLargeScreenWidth).toBe(true);
        expect(result.current.isExtraLargeScreenWidth).toBe(true);
        expect(result.current.shouldUseNarrowLayout).toBe(false);

        // Same-breakpoint resizes within the wide band must not trigger any re-renders
        emitResize({width: 1410, height: 880});
        emitResize({width: 1390, height: 870});
        emitResize({width: 1350, height: 850});
        emitResize({width: 1440, height: 900});
        expect(renderCount).toBe(1);

        // Crossing into narrow layout triggers an immediate update
        emitResize({width: 700, height: 900});
        expect(renderCount).toBe(2);
        expect(result.current.isSmallScreenWidth).toBe(true);
        expect(result.current.shouldUseNarrowLayout).toBe(true);
        expect(result.current.isLargeScreenWidth).toBe(false);

        // Crossing back to wide desktop updates immediately again
        emitResize({width: 1440, height: 900});
        expect(renderCount).toBe(3);
        expect(result.current.isSmallScreenWidth).toBe(false);
        expect(result.current.shouldUseNarrowLayout).toBe(false);
        expect(result.current.isLargeScreenWidth).toBe(true);
    });

    it('does not re-render when mobile web virtual keyboard toggles viewport height', () => {
        currentWindow = {width: 390, height: 844, scale: 1, fontScale: 1};
        currentScreen = {width: 390, height: 844, scale: 1, fontScale: 1};
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount += 1;
            return useResponsiveLayout();
        });

        expect(renderCount).toBe(1);
        expect(result.current.isSmallScreenWidth).toBe(true);
        expect(result.current.shouldUseNarrowLayout).toBe(true);

        // Opening and closing the soft keyboard only changes window height
        emitResize({width: 390, height: 544});
        emitResize({width: 390, height: 844});
        expect(renderCount).toBe(1);
    });

    it('updates when height crosses the isSmallScreen threshold on a medium-width viewport', () => {
        currentWindow = {width: 1024, height: 900, scale: 1, fontScale: 1};
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount += 1;
            return useResponsiveLayout();
        });

        expect(result.current.isSmallScreen).toBe(false);
        expect(renderCount).toBe(1);

        emitResize({width: 1024, height: 750});
        expect(renderCount).toBe(2);
        expect(result.current.isSmallScreen).toBe(true);
    });

    it('updates when landscape mode flips on mobile web', () => {
        mockIsMobile = true;
        currentWindow = {width: 390, height: 844, scale: 1, fontScale: 1};
        currentScreen = {width: 390, height: 844, scale: 1, fontScale: 1};
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount += 1;
            return useResponsiveLayout();
        });

        expect(result.current.isInLandscapeMode).toBe(false);
        expect(renderCount).toBe(1);

        mockIsInLandscapeMode = true;
        emitResize({width: 844, height: 390});
        expect(renderCount).toBe(2);
        expect(result.current.isInLandscapeMode).toBe(true);
        expect(result.current.isSmallScreenWidth).toBe(true);
    });

    it('preserves locked breakpoints during video fullscreen and unlocks on exit', () => {
        currentWindow = {width: 700, height: 800, scale: 1, fontScale: 1};
        currentScreen = {width: 1440, height: 900, scale: 1, fontScale: 1};
        const fullscreen = createFullscreenContexts(true);

        const {result, rerender} = renderHook(() => useResponsiveLayout(), {wrapper: fullscreen.Wrapper});
        expect(fullscreen.lock).toHaveBeenCalledTimes(1);
        expect(result.current.isSmallScreenWidth).toBe(true);
        expect(result.current.shouldUseNarrowLayout).toBe(true);

        // Browser expands to wide fullscreen while video is active: breakpoints remain locked to narrow
        emitResize({width: 1440, height: 900});
        expect(result.current.isSmallScreenWidth).toBe(true);
        expect(result.current.shouldUseNarrowLayout).toBe(true);
        expect(result.current.isLargeScreenWidth).toBe(false);

        // Exiting fullscreen unlocks and resumes live wide breakpoints
        fullscreen.state.isFullScreen = false;
        rerender(undefined);
        expect(fullscreen.unlock).toHaveBeenCalledTimes(1);
        expect(result.current.isSmallScreenWidth).toBe(false);
        expect(result.current.shouldUseNarrowLayout).toBe(false);
        expect(result.current.isLargeScreenWidth).toBe(true);
    });

    it('marks shouldUseNarrowLayout true inside a right-docked modal on wide screens', () => {
        const {result} = renderHook(() => useResponsiveLayout(), {wrapper: RightDockedWrapper});
        expect(result.current.isSmallScreenWidth).toBe(false);
        expect(result.current.isInNarrowPaneModal).toBe(true);
        expect(result.current.shouldUseNarrowLayout).toBe(true);
    });
});
