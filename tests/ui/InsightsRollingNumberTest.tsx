import {render, screen} from '@testing-library/react-native';

import InsightsRollingNumber from '@pages/Insights/charts/InsightsRollingNumber';

import React from 'react';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

describe('InsightsRollingNumber', () => {
    it('removes the old number once it has faded out after gaining a digit', async () => {
        // Given an amount on screen
        const {rerender} = render(
            <InsightsRollingNumber
                text="$99.00"
                value={99}
                variant="h1"
            />,
        );

        // When it crosses into three digits, which fades the old amount out instead of rolling it
        rerender(
            <InsightsRollingNumber
                text="$100.00"
                value={100}
                variant="h1"
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // Then only the new amount is left once the animations have finished
        expect(screen.getByText('$100.00', {includeHiddenElements: true})).toBeOnTheScreen();
        expect(screen.queryByText('$99.00', {includeHiddenElements: true})).not.toBeOnTheScreen();
    });
});
