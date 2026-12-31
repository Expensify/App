import {render, screen} from '@testing-library/react-native';

import type {FlashListProps} from '@shopify/flash-list';

import {FlashList} from '@shopify/flash-list';
import {measureFirstChildLayout, measureItemLayout, measureParentSize} from '@shopify/flash-list/dist/recyclerview/utils/measureLayout';
import React from 'react';
import {View} from 'react-native';

const data = Array.from({length: 200}, (_, index) => index);

function renderItem({item}: {item: number}) {
    return <View testID={`row-${item}`} />;
}

function renderList(props: Partial<FlashListProps<number>> = {}) {
    return (
        <FlashList
            data={data}
            renderItem={renderItem}
            {...props}
        />
    );
}

describe('FlashList layout loops', () => {
    let widthKeepsChanging = false;
    let measurements = 0;
    let itemHeight = 100;
    let warn: jest.SpyInstance;

    beforeEach(() => {
        widthKeepsChanging = false;
        measurements = 0;
        itemHeight = 100;
        warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        jest.mocked(measureParentSize).mockReturnValue({width: 399, height: 899});
        jest.mocked(measureFirstChildLayout).mockImplementation(() => {
            const isSmaller = widthKeepsChanging && measurements++ % 2;
            return {x: 0, y: 0, width: isSmaller ? 359 : 399, height: isSmaller ? 859 : 899};
        });
        jest.mocked(measureItemLayout).mockImplementation(() => ({x: 0, y: 0, width: 99, height: itemHeight}));
    });

    afterEach(() => {
        warn.mockRestore();
    });

    it.each<[string, Partial<FlashListProps<number>>, number]>([
        ['a linear list', {}, 100],
        ['short rows that draw progressively', {}, 1],
        ['a horizontal list', {horizontal: true}, 100],
        ['a grid', {numColumns: 4}, 100],
        ['a masonry list', {masonry: true, numColumns: 3}, 100],
        ['sticky headers', {stickyHeaderIndices: [0, 10]}, 100],
        ['an initial scroll index', {initialScrollIndex: 150}, 20],
        ['an inverted list', {inverted: true}, 100],
    ])('survives a width that keeps changing in %s', (_name, props, height) => {
        // Given widths outside the scrollbar tolerance cannot be settled by patch 012
        widthKeepsChanging = true;
        itemHeight = height;

        // When synchronous layout commits keep alternating those widths
        render(renderList(props));

        // Then the circuit breaker leaves rows visible instead of hitting React's nested-update limit
        expect(screen.getAllByTestId(/^row-/).length).toBeGreaterThan(0);
        expect(warn).toHaveBeenCalled();
    });

    it('does not cut short progressive drawing that keeps adding rows', () => {
        // Given a small batch requires more passes than the stalled-pass limit to fill the viewport
        itemHeight = 32;

        // When the list draws roughly one row per pass
        render(renderList({overrideProps: {initialDrawBatchSize: 1}, drawDistance: 0}));

        // Then drawing reaches the last viewport row without mistaking progress for a loop
        expect(screen.getByTestId('row-28')).toBeTruthy();
        expect(warn).not.toHaveBeenCalled();
    });

    it('measures new data after a width loop stops', () => {
        // Given a width loop has exhausted the guard in the same tick
        widthKeepsChanging = true;
        const result = render(renderList());

        // When new data arrives after the width settles, it must not inherit the stalled budget
        widthKeepsChanging = false;
        result.rerender(renderList({data: data.map((item) => item + 1000)}));

        // Then the new first row is rendered rather than leaving the old data on screen
        expect(screen.getByTestId('row-1000')).toBeTruthy();
    });

    it('keeps up with many data changes in the same tick', () => {
        // Given independent data updates should not share a stalled-pass budget
        const result = render(renderList());

        // When many updates arrive without yielding to the microtask reset
        for (let index = 1; index <= 40; index++) {
            result.rerender(renderList({data: data.map((item) => item + index * 1000)}));
        }

        // Then layout remains responsive to the final update
        expect(screen.getByTestId('row-40000')).toBeTruthy();
        expect(warn).not.toHaveBeenCalled();
    });

    it('can unmount after stopping a width loop', () => {
        // Given a loop has scheduled a microtask reset
        widthKeepsChanging = true;
        const result = render(renderList());

        // When the list unmounts before that reset runs
        // Then the guard does not require another render or leave unmount blocked by the loop
        expect(() => result.unmount()).not.toThrow();
    });
});
