import {render, screen} from '@testing-library/react-native';

import {CARD_TEST_ID, HomePageSkeletonRowCards, HomePageSkeletonSpinnerCard, SPEND_STAT_TEST_ID, SPINNER_TEST_ID} from '@pages/home/HomePageSkeleton';

import React from 'react';

// The cards read `shouldUseNarrowLayout` for horizontal padding only, never for card count or shape.
jest.mock('@hooks/useResponsiveLayout', () => jest.fn(() => ({shouldUseNarrowLayout: false})));

describe('HomePageSkeleton card groups', () => {
    it('contributes two cards from the row group', () => {
        render(<HomePageSkeletonRowCards />);

        expect(screen.getAllByTestId(CARD_TEST_ID)).toHaveLength(2);
        expect(screen.queryByTestId(SPINNER_TEST_ID)).not.toBeOnTheScreen();
    });

    it('stands in for the spend section with stat placeholders rather than list rows', () => {
        // Given the spend section shows a row of label-over-amount stats once it loads
        // When the row group renders while Home loads
        render(<HomePageSkeletonRowCards />);

        // Then its first card holds stat placeholders shaped like those stats, so the layout does not jump on load
        expect(screen.getAllByTestId(SPEND_STAT_TEST_ID)).toHaveLength(2);
    });

    it('contributes one spinner-bearing card from the spinner group', () => {
        render(<HomePageSkeletonSpinnerCard />);

        expect(screen.getAllByTestId(CARD_TEST_ID)).toHaveLength(1);
        expect(screen.getByTestId(SPINNER_TEST_ID)).toBeOnTheScreen();
    });
});
