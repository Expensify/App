import {act, render} from '@testing-library/react-native';

import {ScrollOffsetContext} from '@components/ScrollOffsetContextProvider';
import useScrollRestoration from '@components/Search/primitives/useScrollRestoration';
import SearchResultsSwap, {useMarkSearchResultsReady} from '@components/Search/SearchResultsSwap';

import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import SCREENS from '@src/SCREENS';

import type * as ReactNavigation from '@react-navigation/native';
import type {FlashListRef} from '@shopify/flash-list';
import type {RefObject} from 'react';

import {useFocusEffect} from '@react-navigation/native';
import React, {useEffect, useState} from 'react';

const EXPENSES_QUERY = 'type:expense';
const REPORTS_QUERY = 'type:expense-report';
let mockRoute = {key: 'search', name: SCREENS.SEARCH.ROOT, params: {q: EXPENSES_QUERY, scrollResetKey: 1}};
let mockIsFocused = true;
jest.mock('@hooks/useThemeStyles', () => () => ({opacity0: {opacity: 0}}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useRoute: () => mockRoute,
    useFocusEffect: jest.fn(),
}));
const getScrollOffset = jest.fn(() => 450);
const saveScrollOffset = jest.fn();
const markReady = new Map<string, () => void>();
const scrollToOffset = new Map<string, jest.Mock>();

function Results({query}: {query: string}) {
    const [listRef] = useState((): RefObject<Pick<FlashListRef<unknown>, 'scrollToOffset'>> => {
        const scroll = jest.fn();
        scrollToOffset.set(query, scroll);
        return {current: {scrollToOffset: scroll}};
    });
    markReady.set(query, useMarkSearchResultsReady());
    useScrollRestoration(listRef);
    return null;
}

function Page({query, resetKey}: {query: string; resetKey?: number}) {
    return (
        <ScrollOffsetContext value={{getScrollOffset, saveScrollOffset, getScrollIndex: jest.fn(), saveScrollIndex: jest.fn(), cleanStaleScrollOffsets: jest.fn()}}>
            <SearchResultsSwap
                hash={buildSearchQueryJSON(query)?.hash ?? 0}
                scrollResetKey={resetKey}
                shouldWaitForResults
            >
                <Results
                    key={query}
                    query={query}
                />
            </SearchResultsSwap>
        </ScrollOffsetContext>
    );
}

describe('Search tab scroll reset', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.clearAllMocks();
        markReady.clear();
        scrollToOffset.clear();
        mockIsFocused = true;
        mockRoute = {key: 'search', name: SCREENS.SEARCH.ROOT, params: {q: EXPENSES_QUERY, scrollResetKey: 1}};
        jest.mocked(useFocusEffect).mockImplementation((effect) => {
            const isFocused = mockIsFocused;
            useEffect(() => (isFocused ? effect() : undefined), [effect, isFocused]);
        });
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it.each([
        [EXPENSES_QUERY, REPORTS_QUERY],
        [REPORTS_QUERY, EXPENSES_QUERY],
    ])('resets only the ready destination when switching from %s to %s', (source, destination) => {
        // Given a selected list and a saved nonzero offset for the destination
        mockRoute = {...mockRoute, params: {q: source, scrollResetKey: 1}};
        const {rerender} = render(
            <Page
                query={source}
                resetKey={1}
            />,
        );
        act(() => markReady.get(source)?.());
        scrollToOffset.get(source)?.mockClear();

        // When the other tab prepares underneath the outgoing list
        mockRoute = {...mockRoute, params: {q: destination, scrollResetKey: 2}};
        rerender(
            <Page
                query={destination}
                resetKey={2}
            />,
        );
        expect(scrollToOffset.get(source)).not.toHaveBeenCalled();
        expect(scrollToOffset.get(destination)).not.toHaveBeenCalled();
        act(() => markReady.get(destination)?.());
        act(() => jest.runOnlyPendingTimers());

        // Then the actual destination ref resets, and delayed restoration cannot override it
        expect(scrollToOffset.get(destination)?.mock.calls).toEqual([[{offset: 0, animated: false}]]);
    });

    it('resets a retained list on rapid reversal without remounting it', () => {
        // Given Expenses held on screen while Reports prepares
        const {rerender} = render(
            <Page
                query={EXPENSES_QUERY}
                resetKey={1}
            />,
        );
        act(() => markReady.get(EXPENSES_QUERY)?.());
        const retainedScroll = scrollToOffset.get(EXPENSES_QUERY);
        retainedScroll?.mockClear();
        mockRoute = {...mockRoute, params: {q: REPORTS_QUERY, scrollResetKey: 2}};
        rerender(
            <Page
                query={REPORTS_QUERY}
                resetKey={2}
            />,
        );
        const abandonedReady = markReady.get(REPORTS_QUERY);

        // When the user returns before Reports lays out
        mockRoute = {...mockRoute, params: {q: EXPENSES_QUERY, scrollResetKey: 3}};
        rerender(
            <Page
                query={EXPENSES_QUERY}
                resetKey={3}
            />,
        );
        act(() => abandonedReady?.());
        act(() => jest.runOnlyPendingTimers());

        // Then the same physical list resets and the abandoned destination cannot restore over it
        expect(scrollToOffset.get(EXPENSES_QUERY)).toBe(retainedScroll);
        expect(retainedScroll?.mock.calls).toEqual([[{offset: 0, animated: false}]]);
        expect(scrollToOffset.get(REPORTS_QUERY)).not.toHaveBeenCalled();
    });

    it('preserves normal restoration when returning from details after a reset', () => {
        // Given an already consumed tab reset and a subsequently saved scroll position
        const {rerender} = render(
            <Page
                query={EXPENSES_QUERY}
                resetKey={1}
            />,
        );
        scrollToOffset.get(EXPENSES_QUERY)?.mockClear();
        mockIsFocused = false;
        rerender(
            <Page
                query={EXPENSES_QUERY}
                resetKey={1}
            />,
        );

        // When the screen regains focus without another tab selection
        mockIsFocused = true;
        rerender(
            <Page
                query={EXPENSES_QUERY}
                resetKey={1}
            />,
        );
        act(() => jest.runOnlyPendingTimers());

        // Then normal detail-screen return restores instead of consuming the tab reset again
        expect(scrollToOffset.get(EXPENSES_QUERY)?.mock.calls).toEqual([[{offset: 450, animated: false}]]);
    });

    it('cancels a queued restore when a tab selection supersedes it', () => {
        // Given a normal restoration queued for an existing list
        const {rerender} = render(<Page query={EXPENSES_QUERY} />);

        // When a tab reset takes precedence before the frame executes
        rerender(
            <Page
                query={EXPENSES_QUERY}
                resetKey={1}
            />,
        );
        act(() => jest.runOnlyPendingTimers());

        // Then the stale nonzero command never reaches the list
        expect(scrollToOffset.get(EXPENSES_QUERY)?.mock.calls).toEqual([[{offset: 0, animated: false}]]);
    });
});
