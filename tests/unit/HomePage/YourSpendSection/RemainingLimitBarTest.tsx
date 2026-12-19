import {render, screen} from '@testing-library/react-native';

import RemainingLimitBar from '@pages/home/YourSpendSection/RemainingLimitBar';

import {defaultTheme} from '@src/styles/theme';

import React from 'react';

describe('RemainingLimitBar', () => {
    it('fills green by the share of the limit spent', () => {
        // Given a card that has spent 40% of its limit
        // When the bar renders
        render(
            <RemainingLimitBar
                spentFraction={0.4}
                tooltipText="Remaining limit: $600.00"
            />,
        );

        // Then the fill covers 40% of the track in the success color
        expect(screen.getByTestId('remaining-limit-bar-fill')).toHaveStyle({width: '40%', backgroundColor: defaultTheme.success});
    });

    it('turns red once the whole limit is spent', () => {
        // Given a card that has spent exactly its limit, which the design marks as the point the bar turns red
        // When the bar renders
        render(
            <RemainingLimitBar
                spentFraction={1}
                tooltipText="Remaining limit: $0.00"
            />,
        );

        // Then the fill is full and red
        expect(screen.getByTestId('remaining-limit-bar-fill')).toHaveStyle({width: '100%', backgroundColor: defaultTheme.danger});
    });

    it('keeps the fill inside the track when the limit is exceeded', () => {
        // Given a card that went past its limit, so the spent fraction is above 1
        // When the bar renders
        render(
            <RemainingLimitBar
                spentFraction={1.2}
                tooltipText="Remaining limit: $0.00"
            />,
        );

        // Then the fill stops at the full width and stays red instead of overflowing the track
        expect(screen.getByTestId('remaining-limit-bar-fill')).toHaveStyle({width: '100%', backgroundColor: defaultTheme.danger});
    });
});
