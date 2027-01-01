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

type HookProps = {
    count: number;
    canLoadMoreRows?: boolean;
    isEditingCell?: boolean;
    resultsHash?: number;
};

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
    const initialProps: HookProps = {count: rowCount};
    return renderHook(({count, canLoadMoreRows, isEditingCell, resultsHash}: HookProps) => useScrollRestoration(listRef, count, {canLoadMoreRows, isEditingCell, resultsHash}), {
        initialProps,
        wrapper: Wrapper,
    });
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
        // Given a list that has no position from a previous blur, only the offset the page wrapper saved to the context
        const {listRef, scrollToOffset} = buildList(0);
        renderScrollRestoration(listRef, 150, 1200);

        // When the screen gets focus for the first time
        focus();

        // Then the list is moved to the context offset, since that is the only position we know about
        expect(scrollToOffset).toHaveBeenCalledWith({
            offset: 1200,
            animated: false,
        });
    });

    it('restores the offset the list had on blur, not the clamped one saved to the context', () => {
        // Given the user scrolled to 6049 while the context holds 2803, the offset clamped by a first-page refresh
        const {list, listRef, scrollToOffset} = buildList(0);
        renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        scrollToOffset.mockClear();

        // When the user opens a report and comes back with all rows still loaded
        blur();
        focus();

        // Then the list goes back to where the user really was, once, instead of the clamped context value
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
        expect(scrollToOffset).toHaveBeenCalledWith({
            offset: 6049,
            animated: false,
        });
    });

    it('waits for the dropped rows before restoring, and restores once', () => {
        // Given the user was at 6049 with 150 rows, and a first-page refresh dropped the list to 50 rows while the RHP was open
        const {list, listRef, scrollToOffset} = buildList(0);
        const {rerender} = renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        blur();
        rerender({count: 50});
        list.setOffset(2803);
        scrollToOffset.mockClear();

        // When the user comes back before the dropped rows are loaded again
        focus();

        // Then the list is not moved yet, because 6049 can't be reached with 50 or 100 rows
        expect(scrollToOffset).not.toHaveBeenCalled();
        rerender({count: 100});
        expect(scrollToOffset).not.toHaveBeenCalled();

        // When all the dropped rows are back
        rerender({count: 150});

        // Then the saved position is restored exactly once, and later pages don't move the list again
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
        expect(scrollToOffset).toHaveBeenCalledWith({
            offset: 6049,
            animated: false,
        });
        rerender({count: 200});
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
    });

    it('does not move the list if the user scrolled while the rows were loading', () => {
        // Given the user came back to a list that is still waiting for its dropped rows
        const {list, listRef, scrollToOffset} = buildList(0);
        const {rerender} = renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        blur();
        rerender({count: 50});
        list.setOffset(2803);
        scrollToOffset.mockClear();
        focus();

        // When the user scrolls to 1000 by hand and then the dropped rows arrive
        list.setOffset(1000);
        rerender({count: 150});

        // Then the list stays where the user put it, so we don't pull them away from what they are looking at
        expect(scrollToOffset).not.toHaveBeenCalled();
    });

    it('saves where the user scrolled to if they leave again before the dropped rows arrive', () => {
        // Given the user came back to a list that is still waiting for its dropped rows, and scrolled to 1000 by hand
        const {list, listRef, scrollToOffset} = buildList(0);
        const {rerender} = renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        blur();
        rerender({count: 50});
        list.setOffset(2803);
        focus();
        list.setOffset(1000);
        scrollToOffset.mockClear();

        // When the user opens another report, the dropped rows arrive while it is open, and the user comes back
        blur();
        rerender({count: 150});
        focus();

        // Then the list returns to 1000, where the user last was, not to the older 6049 we were waiting for
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
        expect(scrollToOffset).toHaveBeenCalledWith({
            offset: 1000,
            animated: false,
        });
    });

    it('keeps waiting for the dropped rows if the user leaves again without scrolling', () => {
        // Given the user came back to a list that is still waiting for its dropped rows, and did not scroll
        const {list, listRef, scrollToOffset} = buildList(0);
        const {rerender} = renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        blur();
        rerender({count: 50});
        list.setOffset(2803);
        focus();
        scrollToOffset.mockClear();

        // When the user opens another report and comes back while the rows are still missing, then the rows arrive
        blur();
        focus();
        expect(scrollToOffset).not.toHaveBeenCalled();
        rerender({count: 150});

        // Then the original position is still restored, once
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
        expect(scrollToOffset).toHaveBeenCalledWith({
            offset: 6049,
            animated: false,
        });
    });

    it('stops waiting once no more rows can come in, even if the list came back shorter', () => {
        // Given the user came back to a list that is still waiting for its dropped rows
        const {list, listRef, scrollToOffset} = buildList(0);
        const {rerender} = renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        blur();
        rerender({count: 50});
        list.setOffset(2803);
        focus();
        scrollToOffset.mockClear();

        // When an expense was deleted during the refresh, so recovery ends with 149 rows and nothing more to load
        rerender({count: 149, canLoadMoreRows: false});

        // Then the saved position is restored with the rows that are there, once
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
        expect(scrollToOffset).toHaveBeenCalledWith({
            offset: 6049,
            animated: false,
        });

        // And a new expense that brings the list back to 150 rows later does not move the list again
        rerender({count: 150, canLoadMoreRows: false});
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
    });

    it('does not wait when the list is shorter on focus but no more rows can come in', () => {
        // Given the user was at 6049 with 150 rows, and the list now has 149 rows with nothing more to load
        const {list, listRef, scrollToOffset} = buildList(0);
        const {rerender} = renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        blur();
        rerender({count: 149, canLoadMoreRows: false});
        scrollToOffset.mockClear();

        // When the user comes back
        focus();

        // Then the position is restored right away
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
        expect(scrollToOffset).toHaveBeenCalledWith({
            offset: 6049,
            animated: false,
        });
    });

    it('does not move the list if the user started editing a cell while the rows were loading', () => {
        // Given the user came back to a list that is still waiting for its dropped rows
        const {list, listRef, scrollToOffset} = buildList(0);
        const {rerender} = renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        blur();
        rerender({count: 50});
        list.setOffset(2803);
        focus();
        scrollToOffset.mockClear();

        // When the user starts editing a visible cell without scrolling, and then the dropped rows arrive
        rerender({count: 50, isEditingCell: true});
        rerender({count: 150, isEditingCell: true});
        rerender({count: 150, isEditingCell: false});

        // Then the list stays where it is, so the cell being edited is not moved out of view
        expect(scrollToOffset).not.toHaveBeenCalled();
    });

    it('puts the list back under the RHP once the dropped rows are loaded again', () => {
        // Given the user was at 6049 with 150 rows and opened a report, so the list stays visible under the RHP
        const {list, listRef, scrollToOffset} = buildList(0);
        const {rerender} = renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        blur();
        scrollToOffset.mockClear();

        // When a first-page refresh drops the list to 50 rows, and recovery loads the pages back while the report is still open
        rerender({count: 50});
        list.setOffset(2803);
        rerender({count: 100});
        expect(scrollToOffset).not.toHaveBeenCalled();
        rerender({count: 150});

        // Then the list goes back to 6049 right away, once, without waiting for the report to be closed
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
        expect(scrollToOffset).toHaveBeenCalledWith({
            offset: 6049,
            animated: false,
        });
        rerender({count: 200});
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
    });

    it('puts the list back under the RHP when recovery ends with fewer rows', () => {
        // Given the list under the RHP was dropped to 50 rows by a first-page refresh
        const {list, listRef, scrollToOffset} = buildList(0);
        const {rerender} = renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        blur();
        rerender({count: 50});
        list.setOffset(2803);
        scrollToOffset.mockClear();

        // When recovery ends with 149 rows and nothing more to load, because an expense was deleted
        rerender({count: 149, canLoadMoreRows: false});

        // Then the list is put back with the rows that are there, once
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
        expect(scrollToOffset).toHaveBeenCalledWith({
            offset: 6049,
            animated: false,
        });
    });

    it('does not move the list under the RHP when no rows were dropped', () => {
        // Given the user opened a report from a list of 150 rows
        const {list, listRef, scrollToOffset} = buildList(0);
        const {rerender} = renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        blur();
        scrollToOffset.mockClear();

        // When the list only gets a new row or loses one with nothing more to load, while the report is open
        rerender({count: 151});
        rerender({count: 149, canLoadMoreRows: false});

        // Then the list is not moved until the user comes back
        expect(scrollToOffset).not.toHaveBeenCalled();
    });
    it('puts the list back under the RHP when the user opens another report while still waiting for the dropped rows', () => {
        // Given the user came back to a list that is still waiting for its dropped rows, and did not scroll
        const {list, listRef, scrollToOffset} = buildList(0);
        const {rerender} = renderScrollRestoration(listRef, 150, 2803);
        focus();
        list.setOffset(6049);
        blur();
        rerender({count: 50});
        list.setOffset(2803);
        focus();

        // When the user opens another report and the dropped rows arrive in one go while it is open
        blur();
        scrollToOffset.mockClear();
        rerender({count: 150});

        // Then the list goes back to 6049 right away, without waiting for this report to be closed
        expect(scrollToOffset).toHaveBeenCalledTimes(1);
        expect(scrollToOffset).toHaveBeenCalledWith({
            offset: 6049,
            animated: false,
        });
    });

    describe('when the first-page response lands after the user is already back', () => {
        let frames: FrameRequestCallback[] = [];
        const runFrames = () => {
            while (frames.length > 0) {
                frames.shift()?.(0);
            }
        };

        /** Leaves a list of 150 rows at 6049 and comes back while all of them are still loaded. */
        const comeBackWithAllRowsLoaded = () => {
            const {list, listRef, scrollToOffset} = buildList(0);
            const {rerender} = renderScrollRestoration(listRef, 150, 2803);
            focus();
            runFrames();
            list.setOffset(6049);
            blur();
            focus();
            runFrames();
            scrollToOffset.mockClear();
            return {list, rerender, scrollToOffset};
        };

        beforeEach(() => {
            frames = [];
            jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => frames.push(callback));
        });

        it('waits for the dropped rows and puts the list back', () => {
            // Given the user pressed Back before the response landed, so the list was still complete and nothing had to be waited for
            const {list, rerender, scrollToOffset} = comeBackWithAllRowsLoaded();

            // When the response cuts the list to one page, the scroll is clamped to its end, and the dropped rows load again
            rerender({count: 50});
            list.setOffset(2803);
            runFrames();
            rerender({count: 100});
            expect(scrollToOffset).not.toHaveBeenCalled();
            rerender({count: 150});

            // Then the list goes back to where the user was, because the clamp is not a scroll by the user
            expect(scrollToOffset).toHaveBeenCalledTimes(1);
            expect(scrollToOffset).toHaveBeenCalledWith({offset: 6049, animated: false});
        });

        it('puts the list back where the user scrolled to after coming back', () => {
            // Given the user came back to a complete list and scrolled on to 5000 before the response landed
            const {list, rerender, scrollToOffset} = comeBackWithAllRowsLoaded();
            list.setOffset(5000);

            // When the response cuts the list to one page and the dropped rows load again
            rerender({count: 50});
            list.setOffset(2803);
            runFrames();
            rerender({count: 150});

            // Then the last place they looked at wins over the older position from before they opened the report
            expect(scrollToOffset).toHaveBeenCalledTimes(1);
            expect(scrollToOffset).toHaveBeenCalledWith({offset: 5000, animated: false});
        });

        it('does not move the list if the user scrolls after the rows were dropped', () => {
            // Given the response already cut the list to one page after the user came back
            const {list, rerender, scrollToOffset} = comeBackWithAllRowsLoaded();
            rerender({count: 50});
            list.setOffset(2803);
            runFrames();

            // When the user scrolls to 1000 by hand and then the dropped rows arrive
            list.setOffset(1000);
            rerender({count: 150});

            // Then the list stays where the user put it
            expect(scrollToOffset).not.toHaveBeenCalled();
        });

        it('does not wait when rows went away and no more can come in', () => {
            // Given the user came back to a complete list
            const {rerender, scrollToOffset} = comeBackWithAllRowsLoaded();

            // When a row is deleted and the server has nothing more to load
            rerender({count: 149, canLoadMoreRows: false});
            runFrames();

            // Then the list is left alone, since there is nothing to wait for
            expect(scrollToOffset).not.toHaveBeenCalled();
        });

        it('still puts the list back when a row left it while the report was open', () => {
            // Given a row disappeared under the RHP, so the list is already waiting for it, still at 6049, when the user is back
            const {list, listRef, scrollToOffset} = buildList(0);
            const {rerender} = renderScrollRestoration(listRef, 150, 2803);
            focus();
            runFrames();
            list.setOffset(6049);
            blur();
            rerender({count: 149});
            focus();
            runFrames();
            scrollToOffset.mockClear();

            // When the first-page response lands on top of that and the dropped rows load again
            rerender({count: 50});
            list.setOffset(2803);
            runFrames();
            rerender({count: 150});

            // Then the clamp is not mistaken for a scroll by the user, and the list goes back to 6049
            expect(scrollToOffset).toHaveBeenCalledTimes(1);
            expect(scrollToOffset).toHaveBeenCalledWith({offset: 6049, animated: false});
        });

        it('still puts the list back when a row leaves it just before the response', () => {
            // Given one row went away after the user came back, which does not move the list
            const {list, rerender, scrollToOffset} = comeBackWithAllRowsLoaded();
            rerender({count: 149});
            runFrames();

            // When the first-page response lands and the dropped rows load again
            rerender({count: 50});
            list.setOffset(2803);
            runFrames();
            rerender({count: 149});

            // Then that one row has not used up the wait for the response
            expect(scrollToOffset).toHaveBeenCalledTimes(1);
            expect(scrollToOffset).toHaveBeenCalledWith({offset: 6049, animated: false});
        });

        it('still puts the list back when a row and the rest of the pages go in back-to-back updates', () => {
            // Given one row goes away and the response lands before the first update has settled
            const {list, rerender, scrollToOffset} = comeBackWithAllRowsLoaded();
            rerender({count: 149});
            frames.shift()?.(0);
            rerender({count: 50});

            // When the first update settles before the clamp of the second one is reported
            frames.shift()?.(0);
            frames.shift()?.(0);
            list.setOffset(2803);
            runFrames();
            rerender({count: 150});

            // Then the first update has not ended the wait that belongs to the second one
            expect(scrollToOffset).toHaveBeenCalledTimes(1);
            expect(scrollToOffset).toHaveBeenCalledWith({offset: 6049, animated: false});
        });

        it('uses the latest place when the user scrolled while a missing row was awaited', () => {
            // Given a row disappeared under the RHP, and the user scrolled on to 5000 after coming back
            const {list, listRef, scrollToOffset} = buildList(0);
            const {rerender} = renderScrollRestoration(listRef, 150, 2803);
            focus();
            runFrames();
            list.setOffset(6049);
            blur();
            rerender({count: 149});
            focus();
            runFrames();
            list.setOffset(5000);
            scrollToOffset.mockClear();

            // When the first-page response lands and the dropped rows load again
            rerender({count: 50});
            list.setOffset(2803);
            runFrames();
            rerender({count: 149});

            // Then the list goes back to 5000, where the user was when the rows were dropped
            expect(scrollToOffset).toHaveBeenCalledTimes(1);
            expect(scrollToOffset).toHaveBeenCalledWith({offset: 5000, animated: false});
        });

        it('puts the list back again after a second first-page response', () => {
            // Given the list was already put back once after the user came back
            const {list, rerender, scrollToOffset} = comeBackWithAllRowsLoaded();
            rerender({count: 50});
            list.setOffset(2803);
            runFrames();
            rerender({count: 150});
            scrollToOffset.mockClear();

            // When another first-page response drops the rows and they load again
            rerender({count: 50});
            list.setOffset(2803);
            runFrames();
            rerender({count: 150});

            // Then the position is not lost the second time either
            expect(scrollToOffset).toHaveBeenCalledTimes(1);
            expect(scrollToOffset).toHaveBeenCalledWith({offset: 6049, animated: false});
        });

        it('keeps the wait when the response lands before the list is put back on focus', () => {
            // Given the user came back, but the frame that puts the list back has not run yet
            const {list, listRef, scrollToOffset} = buildList(0);
            const {rerender} = renderScrollRestoration(listRef, 150, 2803);
            focus();
            runFrames();
            list.setOffset(6049);
            blur();
            focus();
            scrollToOffset.mockClear();

            // When the response lands in that gap and the dropped rows load again
            rerender({count: 50});
            frames.shift()?.(0);
            list.setOffset(2803);
            runFrames();
            rerender({count: 150});

            // Then the list still goes back to 6049
            expect(scrollToOffset).toHaveBeenCalledTimes(1);
            expect(scrollToOffset).toHaveBeenCalledWith({offset: 6049, animated: false});
        });

        it('does not carry the position over to a new sort', () => {
            // Given the user came back to a complete list and then sorts it, which keeps the list mounted
            const {list, rerender, scrollToOffset} = comeBackWithAllRowsLoaded();

            // When the first page of the new sort replaces the rows, the view scrolls to the top, and no more rows can load
            rerender({count: 50, resultsHash: 2});
            list.setOffset(0);
            runFrames();
            rerender({count: 50, resultsHash: 2, canLoadMoreRows: false});

            // Then the list stays at the top, because 6049 was a place in the old order
            expect(scrollToOffset).not.toHaveBeenCalled();
        });

        it('stops waiting for the old rows when the user changes the sort', () => {
            // Given a first-page response dropped rows after the user came back, so the list is waiting for them
            const {list, rerender, scrollToOffset} = comeBackWithAllRowsLoaded();
            rerender({count: 50});
            list.setOffset(2803);
            runFrames();

            // When the user changes the sort before those rows are back, and the new sort has as many rows as the old one
            rerender({count: 50, resultsHash: 2});
            list.setOffset(0);
            runFrames();
            rerender({count: 150, resultsHash: 2});

            // Then the old position is not applied to the new order
            expect(scrollToOffset).not.toHaveBeenCalled();
        });
    });
});
