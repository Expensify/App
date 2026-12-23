import {render, screen} from '@testing-library/react-native';

import Text from '@components/Text';
import type TextWithTooltipComponent from '@components/TextWithTooltip';
import Tooltip from '@components/Tooltip';

import React from 'react';

// Jest resolves the native component, which has no tooltip, so the web one is loaded by its file name.
const {default: TextWithTooltip} = jest.requireActual<{default: typeof TextWithTooltipComponent}>('@components/TextWithTooltip/index.web.tsx');

jest.mock('@components/Tooltip', () => ({
    __esModule: true,
    default: jest.fn(({children}: {children: React.ReactNode}) => children),
}));

describe('TextWithTooltip on web', () => {
    it('shows rich content in the line and its plain text in the tooltip', () => {
        // Given an error line with a link, which the line must keep clickable but a tooltip can't hold
        const plainText = 'Bank connection broken. Reconnect to match receipt.';

        // When it renders with the link as its content and the plain text for the tooltip
        render(
            <TextWithTooltip
                text={plainText}
                shouldShowTooltip
            >
                <Text>Reconnect to match receipt</Text>
            </TextWithTooltip>,
        );

        // Then the line shows the link, not the plain text, and the tooltip gets the plain text
        expect(screen.getByText('Reconnect to match receipt')).toBeOnTheScreen();
        expect(screen.queryByText(plainText)).not.toBeOnTheScreen();
        expect(jest.mocked(Tooltip).mock.lastCall?.[0].text).toBe(plainText);
    });
});
