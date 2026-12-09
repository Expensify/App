import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ExpensifyCardIcon from '@assets/images/expensify-card-icon.svg';

import SuggestedSection from '@pages/home/SuggestedSection';
import type {SuggestedItem} from '@pages/home/SuggestedSection/useSuggestedItems';
import useSuggestedItems from '@pages/home/SuggestedSection/useSuggestedItems';

import OnyxListItemProvider from '@src/components/OnyxListItemProvider';
import ONYXKEYS from '@src/ONYXKEYS';

import React, {useSyncExternalStore} from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../../../utils/waitForBatchedUpdates';

jest.mock('@pages/home/SuggestedSection/useSuggestedItems', () => ({
    __esModule: true,
    default: jest.fn(() => []),
}));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string, params?: {current: number; total: number}) => (params ? `${key}:${params.current}/${params.total}` : key)),
    })),
);
jest.mock('@hooks/useResponsiveLayout', () => jest.fn(() => ({shouldUseNarrowLayout: false})));

const mockUseSuggestedItems = jest.mocked(useSuggestedItems);

function buildItem(key: SuggestedItem['key'], onPress = jest.fn()): SuggestedItem {
    return {key, icon: ExpensifyCardIcon, title: `${key} title`, subtitle: `${key} subtitle`, ctaText: `${key} cta`, onPress};
}

function renderSection(isGettingStartedVisible: boolean | undefined) {
    return render(
        <OnyxListItemProvider>
            <SuggestedSection isGettingStartedVisible={isGettingStartedVisible} />
        </OnyxListItemProvider>,
    );
}

describe('SuggestedSection', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockUseSuggestedItems.mockClear();
        mockUseSuggestedItems.mockReturnValue([buildItem('downloadApp'), buildItem('addDisplayName')]);
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it.each([
        ['Getting started shows', true],
        ['Getting started has not reported yet', undefined],
    ])('stays hidden while %s', (_label, isGettingStartedVisible) => {
        // Given suggestions to show
        // When the section renders next to Getting started
        renderSection(isGettingStartedVisible);

        // Then it stays hidden, so the two never show together
        expect(screen.queryByTestId('suggested-section')).not.toBeOnTheScreen();

        // And it doesn't read the suggestions' data, which includes the device wallet on iOS
        expect(mockUseSuggestedItems).not.toHaveBeenCalled();
    });

    it('stays hidden when nothing applies to the user', () => {
        // Given no suggestions
        mockUseSuggestedItems.mockReturnValue([]);

        // When the section renders without Getting started
        renderSection(false);

        // Then it is hidden
        expect(screen.queryByTestId('suggested-section')).not.toBeOnTheScreen();
    });

    it('shows one suggestion at a time and pages to the next', () => {
        // Given two suggestions
        // When the section renders
        renderSection(false);

        // Then only the first shows, with its position
        expect(screen.getByText('downloadApp title')).toBeOnTheScreen();
        expect(screen.queryByText('addDisplayName title')).not.toBeOnTheScreen();
        expect(screen.getByText('common.currentOfTotal:1/2')).toBeOnTheScreen();

        // When the user pages forward
        fireEvent.press(screen.getByLabelText('common.next'));

        // Then the second suggestion shows
        expect(screen.getByText('addDisplayName title')).toBeOnTheScreen();
        expect(screen.getByText('common.currentOfTotal:2/2')).toBeOnTheScreen();
    });

    it('hides the paging controls for a single suggestion', () => {
        // Given one suggestion
        mockUseSuggestedItems.mockReturnValue([buildItem('addDisplayName')]);

        // When the section renders
        renderSection(false);

        // Then there is nothing to page through
        expect(screen.queryByLabelText('common.next')).not.toBeOnTheScreen();
    });

    describe('when a suggestion is completed', () => {
        /** Feeds the section from a store that re-renders it when the list changes, like Onyx does */
        function renderWithLiveItems(initialKeys: Array<SuggestedItem['key']>) {
            let currentItems = initialKeys.map((key) => buildItem(key));
            const listeners = new Set<() => void>();
            const subscribe = (listener: () => void) => {
                listeners.add(listener);
                return () => listeners.delete(listener);
            };
            mockUseSuggestedItems.mockImplementation(() => useSyncExternalStore(subscribe, () => currentItems));
            renderSection(false);
            return (keys: Array<SuggestedItem['key']>) =>
                act(() => {
                    currentItems = keys.map((key) => buildItem(key));
                    for (const listener of listeners) {
                        listener();
                    }
                });
        }

        it('moves to the next suggestion when the one shown is completed', () => {
            // Given the user is on the second of three suggestions
            const setItems = renderWithLiveItems(['downloadApp', 'addDisplayName', 'connectCard']);
            fireEvent.press(screen.getByLabelText('common.next'));

            // When that suggestion is completed
            setItems(['downloadApp', 'connectCard']);

            // Then the one after it shows
            expect(screen.getByText('connectCard title')).toBeOnTheScreen();
            expect(screen.getByText('common.currentOfTotal:2/2')).toBeOnTheScreen();
        });

        it('moves back one when the last suggestion is completed', () => {
            // Given the user is on the last of three suggestions
            const setItems = renderWithLiveItems(['downloadApp', 'addDisplayName', 'connectCard']);
            fireEvent.press(screen.getByLabelText('common.next'));
            fireEvent.press(screen.getByLabelText('common.next'));

            // When that suggestion is completed
            setItems(['downloadApp', 'addDisplayName']);

            // Then the one before it shows
            expect(screen.getByText('addDisplayName title')).toBeOnTheScreen();
            expect(screen.getByText('common.currentOfTotal:2/2')).toBeOnTheScreen();
        });

        it('stays on the suggestion shown when an earlier one is completed', () => {
            // Given the user is on the second of three suggestions
            const setItems = renderWithLiveItems(['downloadApp', 'addDisplayName', 'connectCard']);
            fireEvent.press(screen.getByLabelText('common.next'));

            // When the first suggestion is completed elsewhere
            setItems(['addDisplayName', 'connectCard']);

            // Then the same suggestion still shows, now first
            expect(screen.getByText('addDisplayName title')).toBeOnTheScreen();
            expect(screen.getByText('common.currentOfTotal:1/2')).toBeOnTheScreen();
        });
    });

    it('runs the suggestion action from its button', () => {
        // Given a suggestion
        const onPress = jest.fn();
        mockUseSuggestedItems.mockReturnValue([buildItem('addDisplayName', onPress)]);
        renderSection(false);

        // When the user presses its button
        fireEvent.press(screen.getByText('addDisplayName cta'));

        // Then its action runs
        expect(onPress).toHaveBeenCalled();
    });
});
