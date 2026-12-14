import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ExpensifyCardIcon from '@assets/images/expensify-card-icon.svg';

import {trackFullstoryEvent} from '@libs/Fullstory/utils';

import SuggestedSection from '@pages/home/SuggestedSection';
import type {SuggestedItem} from '@pages/home/SuggestedSection/useSuggestedItems';
import useSuggestedItems from '@pages/home/SuggestedSection/useSuggestedItems';

import OnyxListItemProvider from '@src/components/OnyxListItemProvider';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React, {useSyncExternalStore} from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../../../../utils/getOnyxValue';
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
jest.mock('@libs/Fullstory/utils', () => ({trackFullstoryEvent: jest.fn()}));

const mockUseSuggestedItems = jest.mocked(useSuggestedItems);
const mockTrackFullstoryEvent = jest.mocked(trackFullstoryEvent);

function buildItem(key: SuggestedItem['key'], onPress = jest.fn()): SuggestedItem {
    return {key, icon: ExpensifyCardIcon, title: `${key} title`, subtitle: `${key} subtitle`, ctaText: `${key} cta`, onPress};
}

/** Renders the section and waits for the saved suggestion state to load */
async function renderSection(isGettingStartedVisible: boolean | undefined) {
    render(
        <OnyxListItemProvider>
            <SuggestedSection isGettingStartedVisible={isGettingStartedVisible} />
        </OnyxListItemProvider>,
    );
    await act(waitForBatchedUpdates);
}

async function dismissShown() {
    fireEvent.press(screen.getByText('common.dismiss'));
    await act(waitForBatchedUpdates);
}

function getHomeSuggestions() {
    return getOnyxValue(ONYXKEYS.NVP_HOME_SUGGESTIONS);
}

/** The suggestions tracked with a FullStory event, in order */
function getTrackedKeys(eventName: string) {
    return mockTrackFullstoryEvent.mock.calls.filter(([name]) => name === eventName).map(([, properties]) => ('component_name' in properties ? properties.component_name : undefined));
}

async function pressNext() {
    fireEvent.press(screen.getByLabelText('common.next'));
    // Wait for the slide to end
    await act(waitForBatchedUpdates);
}

describe('SuggestedSection', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockUseSuggestedItems.mockClear();
        mockTrackFullstoryEvent.mockClear();
        mockUseSuggestedItems.mockReturnValue([buildItem('downloadApp'), buildItem('addDisplayName')]);
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it.each([
        ['Getting started shows', true],
        ['Getting started has not reported yet', undefined],
    ])('stays hidden while %s', async (_label, isGettingStartedVisible) => {
        // Given suggestions to show
        // When the section renders next to Getting started
        await renderSection(isGettingStartedVisible);

        // Then it stays hidden, so the two never show together
        expect(screen.queryByTestId('suggested-section')).not.toBeOnTheScreen();

        // And it doesn't read the suggestions' data, which includes the device wallet on iOS
        expect(mockUseSuggestedItems).not.toHaveBeenCalled();
    });

    it('stays hidden when nothing applies to the user', async () => {
        // Given no suggestions
        mockUseSuggestedItems.mockReturnValue([]);

        // When the section renders without Getting started
        await renderSection(false);

        // Then it is hidden
        expect(screen.queryByTestId('suggested-section')).not.toBeOnTheScreen();
    });

    it('shows one suggestion at a time and pages to the next', async () => {
        // Given two suggestions
        // When the section renders
        await renderSection(false);

        // Then only the first shows, with its position
        expect(screen.getByText('downloadApp title')).toBeOnTheScreen();
        expect(screen.queryByText('addDisplayName title')).not.toBeOnTheScreen();
        expect(screen.getByText('common.currentOfTotal:1/2')).toBeOnTheScreen();

        // When the user pages forward
        await pressNext();

        // Then the second suggestion shows
        expect(screen.getByText('addDisplayName title')).toBeOnTheScreen();
        expect(screen.getByText('common.currentOfTotal:2/2')).toBeOnTheScreen();
    });

    it('hides the paging controls for a single suggestion', async () => {
        // Given one suggestion
        mockUseSuggestedItems.mockReturnValue([buildItem('addDisplayName')]);

        // When the section renders
        await renderSection(false);

        // Then there is nothing to page through
        expect(screen.queryByLabelText('common.next')).not.toBeOnTheScreen();
    });

    describe('when the suggestions change', () => {
        /** Feeds the section from a store that re-renders it when the list changes, like Onyx does */
        async function renderWithLiveItems(initialKeys: Array<SuggestedItem['key']>) {
            let currentItems = initialKeys.map((key) => buildItem(key));
            const listeners = new Set<() => void>();
            const subscribe = (listener: () => void) => {
                listeners.add(listener);
                return () => listeners.delete(listener);
            };
            mockUseSuggestedItems.mockImplementation(() => useSyncExternalStore(subscribe, () => currentItems));
            await renderSection(false);
            return (keys: Array<SuggestedItem['key']>) =>
                act(() => {
                    currentItems = keys.map((key) => buildItem(key));
                    for (const listener of listeners) {
                        listener();
                    }
                });
        }

        it('moves to the next suggestion when the one shown is completed', async () => {
            // Given the user is on the second of three suggestions
            const setItems = await renderWithLiveItems(['downloadApp', 'addDisplayName', 'addCard']);
            await pressNext();

            // When that suggestion is completed
            setItems(['downloadApp', 'addCard']);

            // Then the one after it shows
            expect(screen.getByText('addCard title')).toBeOnTheScreen();
            expect(screen.getByText('common.currentOfTotal:2/2')).toBeOnTheScreen();
        });

        it('keeps the suggestion shown when one with a higher priority becomes eligible', async () => {
            // Given a suggestion the user hasn't paged from
            const setItems = await renderWithLiveItems(['addDisplayName']);

            // When a suggestion that goes before it becomes eligible
            setItems(['addCard', 'addDisplayName']);

            // Then the first suggestion still shows, now second
            expect(screen.getByText('addDisplayName title')).toBeOnTheScreen();
            expect(screen.getByText('common.currentOfTotal:2/2')).toBeOnTheScreen();
        });

        it('moves back one when the last suggestion is completed', async () => {
            // Given the user is on the last of three suggestions
            const setItems = await renderWithLiveItems(['downloadApp', 'addDisplayName', 'addCard']);
            await pressNext();
            await pressNext();

            // When that suggestion is completed
            setItems(['downloadApp', 'addDisplayName']);

            // Then the one before it shows
            expect(screen.getByText('addDisplayName title')).toBeOnTheScreen();
            expect(screen.getByText('common.currentOfTotal:2/2')).toBeOnTheScreen();
        });

        it('stays on the suggestion shown when an earlier one is completed', async () => {
            // Given the user is on the second of three suggestions
            const setItems = await renderWithLiveItems(['downloadApp', 'addDisplayName', 'addCard']);
            await pressNext();

            // When the first suggestion is completed elsewhere
            setItems(['addDisplayName', 'addCard']);

            // Then the same suggestion still shows, now first
            expect(screen.getByText('addDisplayName title')).toBeOnTheScreen();
            expect(screen.getByText('common.currentOfTotal:1/2')).toBeOnTheScreen();
        });
    });

    it('dismisses the suggestion shown and moves to the next one', async () => {
        // Given two suggestions
        await renderSection(false);

        // When the user dismisses the first
        await dismissShown();

        // Then the second shows
        expect(screen.queryByText('downloadApp title')).not.toBeOnTheScreen();
        expect(screen.getByText('addDisplayName title')).toBeOnTheScreen();

        // And the dismissal is saved, so it syncs between devices
        expect((await getHomeSuggestions())?.downloadApp?.dismissedAt).toBeDefined();
        expect(getTrackedKeys(CONST.FULLSTORY.EVENT.COMPONENT_CLOSED)).toEqual(['downloadApp']);

        // When the user dismisses that one too
        await dismissShown();

        // Then the slot hides
        expect(screen.queryByTestId('suggested-section')).not.toBeOnTheScreen();
    });

    it('hides a suggestion dismissed on another device', async () => {
        // Given the first suggestion was dismissed elsewhere
        const now = new Date().toISOString();
        await Onyx.set(ONYXKEYS.NVP_HOME_SUGGESTIONS, {downloadApp: {shownAt: now, dismissedAt: now, timesShown: 1}});

        // When the section renders
        await renderSection(false);

        // Then only the other suggestion shows
        expect(screen.queryByText('downloadApp title')).not.toBeOnTheScreen();
        expect(screen.getByText('addDisplayName title')).toBeOnTheScreen();
    });

    it('starts the 30-day period of the suggestion the user sees once the app loads', async () => {
        // Given the app is still loading
        await renderSection(false);

        // Then nothing is saved yet, so the state from another device isn't overwritten
        expect(await getHomeSuggestions()).toBeUndefined();

        // When the app loads
        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
            await waitForBatchedUpdates();
        });

        // Then only the suggestion shown starts its period
        const homeSuggestions = await getHomeSuggestions();
        expect(homeSuggestions?.downloadApp?.shownAt).toBeDefined();
        expect(homeSuggestions?.downloadApp?.timesShown).toBe(1);
        expect(homeSuggestions?.addDisplayName).toBeUndefined();
    });

    it('tracks the suggestion the user sees', async () => {
        // Given two suggestions
        // When the section renders and the user pages forward
        await renderSection(false);
        await pressNext();

        // Then each suggestion shown is tracked
        expect(getTrackedKeys(CONST.FULLSTORY.EVENT.COMPONENT_VIEWED)).toEqual(['downloadApp', 'addDisplayName']);
    });

    it('runs the suggestion action from its button', async () => {
        // Given a suggestion
        const onPress = jest.fn();
        mockUseSuggestedItems.mockReturnValue([buildItem('addDisplayName', onPress)]);
        await renderSection(false);

        // When the user presses its button
        fireEvent.press(screen.getByText('addDisplayName cta'));

        // Then its action runs and is tracked
        expect(onPress).toHaveBeenCalled();
        expect(getTrackedKeys(CONST.FULLSTORY.EVENT.CLICKABLE_ACTION)).toEqual(['addDisplayName']);
    });
});
