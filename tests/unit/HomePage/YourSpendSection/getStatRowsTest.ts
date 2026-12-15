import getStatRows from '@pages/home/YourSpendSection/getStatRows';

function stats(prefix: string, count: number): string[] {
    return Array.from({length: count}, (_, index) => `${prefix}${index + 1}`);
}

describe('getStatRows', () => {
    describe('wide layout', () => {
        it.each([
            [1, [['c1']]],
            [2, [['c1', 'c2']]],
            [3, [['c1', 'c2', 'c3']]],
            [
                4,
                [
                    ['c1', 'c2'],
                    ['c3', 'c4'],
                ],
            ],
        ])('lays out %i company cards per the design table', (count, expected) => {
            // Given Company spend with only cards
            const cards = stats('c', count);

            // When the rows are built for a wide layout
            const rows = getStatRows({totals: [], cards, shouldUseNarrowLayout: false});

            // Then they follow the per-count layout from the design
            expect(rows).toEqual(expected);
        });

        it('puts three cards on their own row below two totals', () => {
            // Given two totals and three cards, which would otherwise split as two then three anyway
            // When the rows are built
            const rows = getStatRows({totals: stats('t', 2), cards: stats('c', 3), shouldUseNarrowLayout: false});

            // Then the totals sit alone above the cards
            expect(rows).toEqual([
                ['t1', 't2'],
                ['c1', 'c2', 'c3'],
            ]);
        });

        it('puts three cards on their own row below a single total', () => {
            // Given one total and three cards, which the four-stat layout would split two and two
            // When the rows are built
            const rows = getStatRows({totals: stats('t', 1), cards: stats('c', 3), shouldUseNarrowLayout: false});

            // Then the cards still fill the second row on their own
            expect(rows).toEqual([['t1'], ['c1', 'c2', 'c3']]);
        });

        it('fills two rows of three with two totals and four cards', () => {
            // Given the largest Reimbursements section
            // When the rows are built
            const rows = getStatRows({totals: stats('t', 2), cards: stats('c', 4), shouldUseNarrowLayout: false});

            // Then six stats make two rows of three, as the design asks
            expect(rows).toEqual([
                ['t1', 't2', 'c1'],
                ['c2', 'c3', 'c4'],
            ]);
        });

        it('puts a single total alone above four cards in two rows of two', () => {
            // Given one total and four cards, which the five-stat layout would split as a total and a card above three cards
            // When the rows are built
            const rows = getStatRows({totals: stats('t', 1), cards: stats('c', 4), shouldUseNarrowLayout: false});

            // Then no card shares the total's row, like the three-card case
            expect(rows).toEqual([['t1'], ['c1', 'c2'], ['c3', 'c4']]);
        });

        it('lays two totals and two cards out as two rows of two', () => {
            // Given two totals and two cards
            // When the rows are built
            const rows = getStatRows({totals: stats('t', 2), cards: stats('c', 2), shouldUseNarrowLayout: false});

            // Then the four-stat layout puts the totals above the cards
            expect(rows).toEqual([
                ['t1', 't2'],
                ['c1', 'c2'],
            ]);
        });

        it('keeps totals and cards on one row when they fit', () => {
            // Given two totals and one card
            // When the rows are built
            const rows = getStatRows({totals: stats('t', 2), cards: stats('c', 1), shouldUseNarrowLayout: false});

            // Then three stats share one row
            expect(rows).toEqual([['t1', 't2', 'c1']]);
        });
    });

    describe('narrow layout', () => {
        it('starts the cards on a new row after the totals', () => {
            // Given one total and three cards
            // When the rows are built for a narrow layout
            const rows = getStatRows({totals: stats('t', 1), cards: stats('c', 3), shouldUseNarrowLayout: true});

            // Then the total sits alone and the cards fill rows of two
            expect(rows).toEqual([['t1'], ['c1', 'c2'], ['c3']]);
        });

        it('lays out up to two stats per row', () => {
            // Given four company cards
            // When the rows are built for a narrow layout
            const rows = getStatRows({totals: [], cards: stats('c', 4), shouldUseNarrowLayout: true});

            // Then they form two rows of two
            expect(rows).toEqual([
                ['c1', 'c2'],
                ['c3', 'c4'],
            ]);
        });
    });
});
