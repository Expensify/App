import {fireEvent, render, screen} from '@testing-library/react-native';

import ExpensifyCardIcon from '@assets/images/expensify-card-icon.svg';

import SuggestedSection from '@pages/home/SuggestedSection';
import type {SuggestedItem} from '@pages/home/SuggestedSection/useSuggestedItems';
import useSuggestedItems from '@pages/home/SuggestedSection/useSuggestedItems';

import OnyxListItemProvider from '@src/components/OnyxListItemProvider';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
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

    it('stays on a valid suggestion when the one shown is completed', () => {
        // Given the user is on the second of two suggestions
        const {rerender} = renderSection(false);
        fireEvent.press(screen.getByLabelText('common.next'));

        // When the second one is completed and drops out
        mockUseSuggestedItems.mockReturnValue([buildItem('downloadApp')]);
        rerender(
            <OnyxListItemProvider>
                <SuggestedSection isGettingStartedVisible={false} />
            </OnyxListItemProvider>,
        );

        // Then the remaining suggestion shows
        expect(screen.getByText('downloadApp title')).toBeOnTheScreen();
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
