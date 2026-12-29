import {act, render} from '@testing-library/react-native';

import SearchResultsSwap, {useMarkSearchResultsReady} from '@components/Search/SearchResultsSwap';

import SearchHeaderReveal from '@pages/Search/SearchPageNarrow/SearchHeaderReveal';

import type {SharedValue} from 'react-native-reanimated';

import React from 'react';
import {makeMutable} from 'react-native-reanimated';

const HEADER_DEFAULT_OFFSET = 0;
const HEADER_HIDDEN_OFFSET = -100;

jest.mock('@hooks/useThemeStyles', () => () => ({opacity0: {opacity: 0}}));
jest.mock('@hooks/useStyleUtils', () => () => ({searchHeaderDefaultOffset: 0}));

const markReadyByHash = new Map<number, (hash: number) => void>();

/** Stands in for Search: registers the callback it would call from its layout callback. */
function Results({hash}: {hash: number}) {
    markReadyByHash.set(hash, useMarkSearchResultsReady());
    return null;
}

const isPreviousListShown = makeMutable(false);
const scrollOffset = makeMutable(0);

function Page({hash, topBarOffset, shouldWaitForResults = true, scrollResetKey}: {hash: number; topBarOffset: SharedValue<number>; shouldWaitForResults?: boolean; scrollResetKey?: number}) {
    return (
        <SearchResultsSwap
            hash={hash}
            scrollResetKey={scrollResetKey}
            shouldWaitForResults={shouldWaitForResults}
        >
            <SearchHeaderReveal
                topBarOffset={topBarOffset}
                scrollOffset={scrollOffset}
                isPreviousListShown={isPreviousListShown}
                animationDuration={300}
            />
            <Results
                key={hash}
                hash={hash}
            />
        </SearchResultsSwap>
    );
}

function layOut(hash: number) {
    act(() => markReadyByHash.get(hash)?.(hash));
}

describe('SearchHeaderReveal', () => {
    beforeEach(() => {
        markReadyByHash.clear();
        isPreviousListShown.set(false);
        scrollOffset.set(0);
    });

    it('brings the header back only once the new results stop being covered by the previous ones', () => {
        // Given the results of the first search on screen with the header scrolled away
        const topBarOffset = makeMutable(HEADER_DEFAULT_OFFSET);
        const {rerender} = render(
            <Page
                hash={1}
                topBarOffset={topBarOffset}
            />,
        );
        layOut(1);
        topBarOffset.set(HEADER_HIDDEN_OFFSET);

        // When another search starts while the previous list is still on screen
        rerender(
            <Page
                hash={2}
                topBarOffset={topBarOffset}
            />,
        );

        // Then the header stays hidden and the scroll handler ignores the previous list, which the user still sees
        expect(topBarOffset.get()).toBe(HEADER_HIDDEN_OFFSET);
        expect(isPreviousListShown.get()).toBe(true);

        // When the new results lay out and replace the previous list, which had scrolled down
        scrollOffset.set(500);
        layOut(2);

        // Then the header comes back, as the new list opens at its top without a scroll event, and scrolling counts again
        expect(topBarOffset.get()).toBe(HEADER_DEFAULT_OFFSET);
        expect(isPreviousListShown.get()).toBe(false);
        expect(scrollOffset.get()).toBe(0);
    });

    it('brings the header back at once when nothing covers the new results', () => {
        // Given the results of the first search on screen with the header scrolled away
        const topBarOffset = makeMutable(HEADER_DEFAULT_OFFSET);
        const {rerender} = render(
            <Page
                hash={1}
                topBarOffset={topBarOffset}
            />,
        );
        layOut(1);
        topBarOffset.set(HEADER_HIDDEN_OFFSET);

        // When another search starts without waiting for its results, as when it shows a loading skeleton
        rerender(
            <Page
                hash={2}
                topBarOffset={topBarOffset}
                shouldWaitForResults={false}
            />,
        );

        // Then the header comes back right away and scrolling counts, since the previous list is gone
        expect(topBarOffset.get()).toBe(HEADER_DEFAULT_OFFSET);
        expect(isPreviousListShown.get()).toBe(false);
    });

    it('leaves the header alone when the user goes back to the search still on screen', () => {
        // Given the first search on screen, scrolled with the header away, while the second one loads under it
        const topBarOffset = makeMutable(HEADER_DEFAULT_OFFSET);
        const {rerender} = render(
            <Page
                hash={1}
                topBarOffset={topBarOffset}
            />,
        );
        layOut(1);
        rerender(
            <Page
                hash={2}
                topBarOffset={topBarOffset}
            />,
        );
        topBarOffset.set(HEADER_HIDDEN_OFFSET);

        // When the user goes back to the first search before the second one lays out
        rerender(
            <Page
                hash={1}
                topBarOffset={topBarOffset}
            />,
        );

        // Then the header stays where the still scrolled first list left it, and scrolling that list counts again
        expect(topBarOffset.get()).toBe(HEADER_HIDDEN_OFFSET);
        expect(isPreviousListShown.get()).toBe(false);
    });

    it('reveals the header when a native tab selection reactivates retained results', () => {
        // Given a scrolled native tab whose results stay mounted while the other tab loads
        const topBarOffset = makeMutable(HEADER_DEFAULT_OFFSET);
        const {rerender} = render(
            <Page
                hash={1}
                topBarOffset={topBarOffset}
                scrollResetKey={1}
            />,
        );
        layOut(1);
        topBarOffset.set(HEADER_HIDDEN_OFFSET);
        scrollOffset.set(500);
        rerender(
            <Page
                hash={2}
                topBarOffset={topBarOffset}
                scrollResetKey={2}
            />,
        );
        expect(topBarOffset.get()).toBe(HEADER_HIDDEN_OFFSET);

        // When a new selection returns to the retained tab before the replacement lays out
        rerender(
            <Page
                hash={1}
                topBarOffset={topBarOffset}
                scrollResetKey={3}
            />,
        );

        // Then header bookkeeping resets along with the requested native list reset
        expect(topBarOffset.get()).toBe(HEADER_DEFAULT_OFFSET);
        expect(scrollOffset.get()).toBe(0);
        expect(isPreviousListShown.get()).toBe(false);
    });
});
