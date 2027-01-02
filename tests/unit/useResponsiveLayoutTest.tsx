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
            for (const handler of changeHandlers) {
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
        // Given three components that use the hook at the same time
        const first = renderHook(() => useResponsiveLayout());
        const second = renderHook(() => useResponsiveLayout());
        const third = renderHook(() => useResponsiveLayout());

        // Then they share one Dimensions listener, because the breakpoint store is module-level
        expect(addEventListenerSpy).toHaveBeenCalledTimes(1);
        expect(changeHandlers.size).toBe(1);

        // When two of them unmount
        first.unmount();
        second.unmount();

        // Then the listener stays, because one component still uses it
        expect(removeListenerMocks.at(0)).not.toHaveBeenCalled();

        // When the last one unmounts
        third.unmount();

        // Then the listener is removed, so nothing keeps listening to resizes once no component needs them
        expect(removeListenerMocks.at(0)).toHaveBeenCalledTimes(1);
        expect(changeHandlers.size).toBe(0);
    });

    it('does not re-render on same-breakpoint desktop resizes and updates immediately when crossing a breakpoint', () => {
        // Given a wide desktop window
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount += 1;
            return useResponsiveLayout();
        });
        expect(renderCount).toBe(1);
        expect(result.current.isLargeScreenWidth).toBe(true);
        expect(result.current.isExtraLargeScreenWidth).toBe(true);
        expect(result.current.shouldUseNarrowLayout).toBe(false);

        // When the window is resized without leaving the wide breakpoint
        emitResize({width: 1410, height: 880});
        emitResize({width: 1390, height: 870});
        emitResize({width: 1350, height: 850});
        emitResize({width: 1440, height: 900});

        // Then the hook does not re-render, because no breakpoint changed
        expect(renderCount).toBe(1);

        // When the window is resized into the narrow layout
        emitResize({width: 700, height: 900});

        // Then the hook re-renders once with the narrow breakpoints, without waiting for a debounce
        expect(renderCount).toBe(2);
        expect(result.current.isSmallScreenWidth).toBe(true);
        expect(result.current.shouldUseNarrowLayout).toBe(true);
        expect(result.current.isLargeScreenWidth).toBe(false);

        // When the window is resized back to wide
        emitResize({width: 1440, height: 900});

        // Then the hook re-renders once more with the wide breakpoints
        expect(renderCount).toBe(3);
        expect(result.current.isSmallScreenWidth).toBe(false);
        expect(result.current.shouldUseNarrowLayout).toBe(false);
        expect(result.current.isLargeScreenWidth).toBe(true);
    });

    it('does not re-render when mobile web virtual keyboard toggles viewport height', () => {
        // Given a phone-sized mobile web window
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

        // When the soft keyboard opens and closes, which only changes the window height
        emitResize({width: 390, height: 544});
        emitResize({width: 390, height: 844});

        // Then the hook does not re-render, because no breakpoint depends on the window height here
        expect(renderCount).toBe(1);
    });

    it('does not re-render when only the height changes on a medium-width viewport', () => {
        // Given a medium-width window
        currentWindow = {width: 1024, height: 900, scale: 1, fontScale: 1};
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount += 1;
            return useResponsiveLayout();
        });
        expect(renderCount).toBe(1);
        expect(result.current.isMediumScreenWidth).toBe(true);

        // When the window gets shorter than the mobile breakpoint while keeping its width
        emitResize({width: 1024, height: 750});

        // Then the hook does not re-render and the width breakpoints stay the same, because none of them depends on the window height
        expect(renderCount).toBe(1);
        expect(result.current.isSmallScreenWidth).toBe(false);
        expect(result.current.isMediumScreenWidth).toBe(true);
        expect(result.current.isLargeScreenWidth).toBe(false);
        expect(result.current.shouldUseNarrowLayout).toBe(false);
    });

    it('updates when landscape mode flips on mobile web', () => {
        // Given a phone-sized mobile web window in portrait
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

        // When the phone is rotated to landscape
        mockIsInLandscapeMode = true;
        emitResize({width: 844, height: 390});

        // Then the hook re-renders in landscape mode and keeps the narrow layout, because landscape phones still use it
        expect(renderCount).toBe(2);
        expect(result.current.isInLandscapeMode).toBe(true);
        expect(result.current.isSmallScreenWidth).toBe(true);
    });

    it('preserves locked breakpoints during video fullscreen and unlocks on exit', () => {
        // Given a narrow window that starts video fullscreen
        currentWindow = {width: 700, height: 800, scale: 1, fontScale: 1};
        currentScreen = {width: 1440, height: 900, scale: 1, fontScale: 1};
        const fullscreen = createFullscreenContexts(true);
        const {result, rerender} = renderHook(() => useResponsiveLayout(), {wrapper: fullscreen.Wrapper});

        // Then the hook locks the narrow size
        expect(fullscreen.lock).toHaveBeenCalledTimes(1);
        expect(result.current.isSmallScreenWidth).toBe(true);
        expect(result.current.shouldUseNarrowLayout).toBe(true);

        // When the browser expands the window to the fullscreen size
        emitResize({width: 1440, height: 900});

        // Then the breakpoints stay narrow, so the page behind the video does not switch layout
        expect(result.current.isSmallScreenWidth).toBe(true);
        expect(result.current.shouldUseNarrowLayout).toBe(true);
        expect(result.current.isLargeScreenWidth).toBe(false);

        // When fullscreen ends
        fullscreen.state.isFullScreen = false;
        rerender(undefined);

        // Then the lock is released and the live wide breakpoints apply, because the viewport has already left fullscreen by then
        expect(fullscreen.unlock).toHaveBeenCalledTimes(1);
        expect(result.current.isSmallScreenWidth).toBe(false);
        expect(result.current.shouldUseNarrowLayout).toBe(false);
        expect(result.current.isLargeScreenWidth).toBe(true);
    });

    it('marks shouldUseNarrowLayout true inside a right-docked modal on wide screens', () => {
        // Given a component inside a right-docked modal on a wide window
        const {result} = renderHook(() => useResponsiveLayout(), {wrapper: RightDockedWrapper});

        // Then it uses the narrow layout, because the right-docked pane is narrow even though the window is not
        expect(result.current.isSmallScreenWidth).toBe(false);
        expect(result.current.isInNarrowPaneModal).toBe(true);
        expect(result.current.shouldUseNarrowLayout).toBe(true);
    });
});
