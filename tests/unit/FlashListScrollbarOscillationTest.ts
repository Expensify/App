import type {RecyclerViewProps} from '@shopify/flash-list/dist/recyclerview/RecyclerViewProps';

import {RecyclerViewManager} from '@shopify/flash-list/dist/recyclerview/RecyclerViewManager';
import {Platform} from 'react-native';

import createMock from '../utils/createMock';

function createManager() {
    const manager = new RecyclerViewManager<number>(createMock<RecyclerViewProps<number>>({data: [0]}));
    manager.updateLayoutParams({width: 300, height: 400}, 0);
    manager.modifyChildrenLayout([{index: 0, dimensions: {width: 300, height: 50}}], 1);
    return manager;
}

describe('FlashList scrollbar oscillation', () => {
    beforeEach(() => {
        jest.replaceProperty(Platform, 'OS', 'web');
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it.each([3, 8])('locks repeated widths measured %i times per change', (repeats) => {
        // Given a nested list measures each width three times per change, and eight repeats is the most the
        // history keeps before it treats the width as settled
        const manager = createManager();

        // When repeated measurements would otherwise crowd width changes out of the history
        const widths = [300, 285, 300].flatMap((width) => Array<number>(repeats).fill(width));
        for (const width of [...widths, 285]) {
            manager.updateLayoutParams({width, height: 400}, 0);
        }

        // Then a lock exists, rather than allowing the same scrollbar cycle to repeat indefinitely
        expect(manager.resetScrollbarOscillation()).toBe(true);
    });

    it('forgets toggles separated by renders at a stable width', () => {
        // Given the content crosses the scroll boundary now and then over a session, with many ordinary
        // renders at a stable width in between, which is not a flicker
        const manager = createManager();

        // When each toggle is followed by the width holding for a full history length of renders
        for (const width of [300, 285, 300, 285, 300, 285, 300, 285, 300, 285]) {
            for (let render = 0; render < 9; render++) {
                manager.updateLayoutParams({width, height: 400}, 0);
            }
            // Then rows keep following the measured width rather than pinning to the narrower one
            expect(manager.getChildContainerDimensions().width).toBe(width);
        }
        expect(manager.resetScrollbarOscillation()).toBe(false);
    });

    it('does not lock a genuine resize with repeated measurements', () => {
        // Given a real resize passes through more than two widths
        const manager = createManager();

        // When each resize width is measured repeatedly, as with nested lists
        for (const width of [300, 300, 295, 295, 290, 290, 285, 285, 280, 280]) {
            manager.updateLayoutParams({width, height: 400}, 0);
            // Then rows continue following the viewport instead of retaining an earlier width
            expect(manager.getChildContainerDimensions().width).toBe(width);
        }
        expect(manager.resetScrollbarOscillation()).toBe(false);
    });

    it('releases an oscillation lock for a width outside the pair', () => {
        // Given a scrollbar lock must not survive a later window resize
        const manager = createManager();
        for (const width of [300, 285, 300, 285, 300, 285, 300, 285, 300]) {
            manager.updateLayoutParams({width, height: 400}, 0);
        }
        expect(manager.getChildContainerDimensions().width).toBe(285);

        // When a real resize leaves the scrollbar pair
        manager.updateLayoutParams({width: 350, height: 400}, 0);

        // Then the old lock no longer constrains the rows
        expect(manager.getChildContainerDimensions().width).toBe(350);
        expect(manager.resetScrollbarOscillation()).toBe(false);
    });
});
