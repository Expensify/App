import {fireEvent, render, screen} from '@testing-library/react-native';

import ConciergeHistoryButton from '@pages/inbox/ConciergeHistoryButton';

import React from 'react';

jest.mock('@pages/inbox/ConciergeHistoryIcon', () => jest.fn(() => null));

describe('ConciergeHistoryButton', () => {
    it('reports its layout to the tooltip around it', () => {
        // Given the button inside an educational tooltip, which passes it an onLayout and shows only after that is called
        const onLayout = jest.fn();
        render(
            <ConciergeHistoryButton
                onPress={jest.fn()}
                onLayout={onLayout}
            />,
        );

        // When the button gets its layout
        fireEvent(screen.getByRole('button'), 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 40, height: 40}}});

        // Then the tooltip hears about it, so it can show next to the button
        expect(onLayout).toHaveBeenCalledTimes(1);
    });
});
