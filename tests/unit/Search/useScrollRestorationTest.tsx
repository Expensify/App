import {renderHook} from '@testing-library/react-native';

import {ScrollOffsetContext} from '@components/ScrollOffsetContextProvider';
import useScrollRestoration from '@components/Search/primitives/useScrollRestoration';

import type {FlashListRef} from '@shopify/flash-list';
import type {ComponentProps, ReactNode, RefObject} from 'react';

import React from 'react';

type FocusEffect = () => void | (() => void);

let focusEffect: FocusEffect | undefined;
let blurCleanup: (() => void) | undefined;

jest.mock('@react-navigation/native', () => ({
    useRoute: () => ({key: 'Search_Root', name: 'Search_Root'}),
    useFocusEffect: (effect: FocusEffect) => {
        focusEffect = effect;
    },
}));

function focus() {
    const cleanup = focusEffect?.();
    blurCleanup = typeof cleanup === 'function' ? cleanup : undefined;
}

function blur() {
    blurCleanup?.();
    blurCleanup = undefined;
}

type ContextValue = ComponentProps<typeof ScrollOffsetContext.Provider>['value'];

function buildList(initialOffset: number) {
    let currentOffset = initialOffset;
    const scrollToOffset = jest.fn(({offset}: {offset: number}) => {
        currentOffset = offset;
    });
    const list = {
        scrollToOffset,
        getAbsoluteLastScrollOffset: () => currentOffset,
        setOffset: (offset: number) => {
            currentOffset = offset;
        },
    };
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test-only: the hook only calls these two methods
    const flashList = list as unknown as FlashListRef<unknown>;
    const listRef: RefObject<FlashListRef<unknown> | null> = {current: flashList};
    return {list, listRef, scrollToOffset};
}

function renderScrollRestoration(listRef: RefObject<FlashListRef<unknown> | null>, rowCount: number, contextOffset: number | undefined) {
    const contextValue: ContextValue = {
        saveScrollOffset: () => {},
        getScrollOffset: () => contextOffset,
        saveScrollIndex: () => {},
        getScrollIndex: () => undefined,
        cleanStaleScrollOffsets: () => {},
    };
    function Wrapper({children}: {children: ReactNode}) {
        return <ScrollOffsetContext.Provider value={contextValue}>{children}</ScrollOffsetContext.Provider>;
    }
    return renderHook(({count}: {count: number}) => useScrollRestoration(listRef, count), {initialProps: {count: rowCount}, wrapper: Wrapper});
}

describe('useScrollRestoration', () => {
    beforeEach(() => {
        focusEffect = undefined;
        blurCleanup = undefined;
        jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => {
            callback(0);
            return 0;
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('uses the context offset on the first focus', () => {
        const {listRef, scrollToOffset} = buildList(0);
        renderScrollRestoration(listRef, 150, 1200);

        focus();

        expect(scrollToOffset).toHaveBeenCalledWith({
            offset: 1200,
            animated: false,
        });
    });

    it('restores the offset the list had on blur, not the clamped one saved to the context', () => {
        const {list, listRef, scrollToOffset} = buildList(0);
        renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        scrollToOffset.mockClear();

        blur();
        focus();

        expect(scrollToOffset).toHaveBeenCalledTimes(1);
        expect(scrollToOffset).toHaveBeenCalledWith({
            offset: 6049,
            animated: false,
        });
    });

    it('waits for the dropped rows before restoring, and restores once', () => {
        const {list, listRef, scrollToOffset} = buildList(0);
        const {rerender} = renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        blur();

        // A first-page refresh lands while the RHP is open
        rerender({count: 50});
        list.setOffset(2803);
        scrollToOffset.mockClear();
        focus();
        expect(scrollToOffset).not.toHaveBeenCalled();

        rerender({count: 100});
        expect(scrollToOffset).not.toHaveBeenCalled();

        rerender({count: 150});
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
        expect(scrollToOffset).toHaveBeenCalledWith({
            offset: 6049,
            animated: false,
        });

        rerender({count: 200});
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
    });

    it('does not move the list if the user scrolled while the rows were loading', () => {
        const {list, listRef, scrollToOffset} = buildList(0);
        const {rerender} = renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        blur();

        rerender({count: 50});
        list.setOffset(2803);
        scrollToOffset.mockClear();
        focus();

        list.setOffset(1000);
        rerender({count: 150});

        expect(scrollToOffset).not.toHaveBeenCalled();
    });
});
