import {act, renderHook} from '@testing-library/react-native';

import useReportScrollManager from '@hooks/useReportScrollManager';

import {ActionListContext, useActionListContext} from '@pages/inbox/ActionListContext';
import type ActionListRefType from '@pages/inbox/ActionListTypes';

import type {ReactNode} from 'react';

import {makeMutable} from 'react-native-reanimated';

/**
 * `useReportScrollManager` resolves the list ref via `getListRef()` at call time (never captured at
 * init). `scrollToIndex` takes an options object — ReportActionItemMessageEdit's Android Chrome
 * keyboard hack passes `{animated: false}` to scroll instantly while the composer is focused.
 */

// Returns the ref to register plus a typed handle to the spies for assertions. The spy object
// implements only the methods the scroll handlers invoke.
function buildMockListRef() {
    const methods = {
        scrollToIndex: jest.fn(),
        scrollToOffset: jest.fn(),
        scrollToEnd: jest.fn(),
        getNativeScrollRef: jest.fn(() => ({scrollToEnd: jest.fn()})),
    };
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const ref = {current: methods} as unknown as ActionListRefType;
    return {ref, methods};
}

// Context value backed by a closure holder so registering a ref is visible to the manager's getListRef().
function buildContextValue() {
    let held: ActionListRefType = null;
    return {
        scrollOffsetRef: {current: 0},
        scrollMetricsSV: makeMutable({offset: 0, distanceToOldestEnd: 0, distanceToNewestEnd: 0, viewportHeight: 0}),
        syncScrollSharedValues: () => {},
        collapsedHeaderHeightSV: makeMutable(0),
        getScrollOffset: () => 0,
        registerListRef: (ref: ActionListRefType) => {
            held = ref;
        },
        getListRef: () => held,
    };
}

function renderManager(useManager: typeof useReportScrollManager = useReportScrollManager) {
    const contextValue = buildContextValue();
    function Wrapper({children}: {children: ReactNode}) {
        return <ActionListContext.Provider value={contextValue}>{children}</ActionListContext.Provider>;
    }
    return renderHook(
        () => {
            const manager = useManager();
            const {registerListRef} = useActionListContext();
            return {manager, registerListRef};
        },
        {wrapper: Wrapper},
    );
}

describe('useReportScrollManager', () => {
    it('resolves the list ref at call time, not at init (register AFTER the manager is created)', () => {
        // Given a manager created before its list ref is registered.
        const {result} = renderManager();
        const {ref, methods} = buildMockListRef();

        // When the list registers and a scroll is requested afterward.
        act(() => {
            result.current.registerListRef(ref);
        });

        act(() => {
            result.current.manager.scrollToBottom();
        });

        // Then the list handles the scroll so its virtualization and footer positioning stay active.
        expect(methods.scrollToEnd).toHaveBeenCalledWith({animated: false});
        expect(methods.getNativeScrollRef).not.toHaveBeenCalled();
    });

    it('no-ops when no ref is registered', () => {
        // Given a manager whose list has not mounted yet.
        const {result} = renderManager();

        // When any scroll command runs, then it tolerates the absent list.
        expect(() => {
            act(() => {
                result.current.manager.scrollToBottom();
                result.current.manager.scrollToIndex(3);
                result.current.manager.scrollToOffset(100);
                result.current.manager.scrollToIndex(1, {animated: false});
            });
        }).not.toThrow();
    });

    it('scrollToIndex calls through to the registered ref and defaults to a non-animated (instant) scroll on native', () => {
        const {result} = renderManager();
        const {ref, methods} = buildMockListRef();
        act(() => result.current.registerListRef(ref));

        act(() => result.current.manager.scrollToIndex(5));

        expect(methods.scrollToIndex).toHaveBeenCalledWith({index: 5, animated: false});
    });

    it('scrollToOffset calls through to the registered ref', () => {
        const {result} = renderManager();
        const {ref, methods} = buildMockListRef();
        act(() => result.current.registerListRef(ref));

        act(() => result.current.manager.scrollToOffset(250));

        expect(methods.scrollToOffset).toHaveBeenCalledWith(expect.objectContaining({offset: 250}));
    });

    it('scrollToIndex forwards the animated option to the registered ref (Android Chrome keyboard hack)', () => {
        const {result} = renderManager();
        const {ref, methods} = buildMockListRef();
        act(() => result.current.registerListRef(ref));

        act(() => result.current.manager.scrollToIndex(2, {animated: false}));

        expect(methods.scrollToIndex).toHaveBeenCalledWith({index: 2, animated: false});
    });

    describe('on web', () => {
        const useWebReportScrollManager = jest.requireActual<{default: typeof useReportScrollManager}>('@hooks/useReportScrollManager/index.web.ts').default;
        const scrollEndDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'onscrollend');

        afterEach(() => {
            if (!scrollEndDescriptor) {
                return;
            }
            Object.defineProperty(HTMLElement.prototype, 'onscrollend', scrollEndDescriptor);
        });

        it('animates the scroll to an index where the browser reports when a smooth scroll ends', () => {
            // Given a browser with the scrollend event
            const {result} = renderManager(useWebReportScrollManager);
            const {ref, methods} = buildMockListRef();
            act(() => result.current.registerListRef(ref));

            // When the action badge pill asks for an animated scroll
            act(() => result.current.manager.scrollToIndex(5, {animated: true, viewPosition: 0}));

            // Then the list scrolls smoothly to the target
            expect(methods.scrollToIndex).toHaveBeenCalledWith({index: 5, animated: true, viewPosition: 0});
        });

        it('jumps to an index where the browser has no scrollend event, like iOS 18 Safari', () => {
            // Given a browser without scrollend, where a smooth scroll leaves the chat blank and makes later jumps snap back to its target
            Reflect.deleteProperty(HTMLElement.prototype, 'onscrollend');
            const {result} = renderManager(useWebReportScrollManager);
            const {ref, methods} = buildMockListRef();
            act(() => result.current.registerListRef(ref));

            // When the action badge pill asks for an animated scroll
            act(() => result.current.manager.scrollToIndex(5, {animated: true, viewPosition: 0}));

            // Then the list jumps to the target, like the Latest messages pill does
            expect(methods.scrollToIndex).toHaveBeenCalledWith({index: 5, animated: false, viewPosition: 0});
        });
    });
});
