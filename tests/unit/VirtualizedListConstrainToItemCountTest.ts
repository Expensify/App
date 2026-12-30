/** Verifies the patched react-native-web VirtualizedList keeps the render window inside the list. */
type Cells = {first: number; last: number};
type ConstrainProps = {data: unknown[]; getItemCount: (data: unknown[]) => number; maxToRenderPerBatch?: number};

const VirtualizedList = jest.requireActual<{default: {_constrainToItemCount: (cells: Cells, props: ConstrainProps) => Cells}}>(
    'react-native-web/dist/vendor/react-native/VirtualizedList',
).default;

const props: ConstrainProps = {data: Array.from({length: 30}), getItemCount: (data) => data.length, maxToRenderPerBatch: 10};

describe('react-native-web VirtualizedList._constrainToItemCount', () => {
    it('clamps a negative first index to 0', () => {
        // Given a window shifted above the list start, as maintainVisibleContentPosition can do
        const cells = {first: -2, last: 10};

        // When the window is constrained to the item count
        // eslint-disable-next-line no-underscore-dangle -- the patched method is a private static of react-native-web
        const result = VirtualizedList._constrainToItemCount(cells, props);

        // Then first stays at the list start instead of going negative
        expect(result).toEqual({first: 0, last: 10});
    });

    it('starts at 0 when the list is shorter than one batch', () => {
        // Given a list with fewer items than maxToRenderPerBatch
        const shortListProps: ConstrainProps = {...props, data: Array.from({length: 3})};

        // When a window past the last item is constrained to the item count
        // eslint-disable-next-line no-underscore-dangle -- the patched method is a private static of react-native-web
        const result = VirtualizedList._constrainToItemCount({first: 1, last: 8}, shortListProps);

        // Then the window covers the whole list
        expect(result).toEqual({first: 0, last: 2});
    });

    it('keeps a valid window and caps first one batch before the end', () => {
        // Given a window inside the list and one shifted past the last item
        const inside = {first: 5, last: 15};
        const pastEnd = {first: 25, last: 40};

        // When both are constrained to the item count
        // eslint-disable-next-line no-underscore-dangle -- the patched method is a private static of react-native-web
        const results = [inside, pastEnd].map((cells) => VirtualizedList._constrainToItemCount(cells, props));

        // Then the inside window is unchanged and the other starts one batch before the end
        expect(results).toEqual([
            {first: 5, last: 15},
            {first: 19, last: 29},
        ]);
    });
});
