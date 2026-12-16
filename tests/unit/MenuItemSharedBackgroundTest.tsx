import {fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import MenuItem from '@components/MenuItem';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import Text from '@components/Text';

import useTheme from '@hooks/useTheme';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const ROW_ACCESSIBILITY_LABEL = 'Business checking';
const MESSAGE_TEXT = 'This account requires attention';

function renderSharedBackgroundRow(onPress?: () => void) {
    render(
        <OnyxListItemProvider>
            <MenuItem.SharedBackground>
                <MenuItem.SharedBackgroundRoot
                    accessibilityLabel={ROW_ACCESSIBILITY_LABEL}
                    onPress={onPress}
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                >
                    <MenuItem.Row>
                        <MenuItem.Content>
                            <MenuItem.Title>{ROW_ACCESSIBILITY_LABEL}</MenuItem.Title>
                        </MenuItem.Content>
                    </MenuItem.Row>
                </MenuItem.SharedBackgroundRoot>
                <Text>{MESSAGE_TEXT}</Text>
            </MenuItem.SharedBackground>
        </OnyxListItemProvider>,
    );
}

/** The shared background is the first host view */
function getSharedBackgroundView() {
    return screen.root;
}

function getPressedBackgroundColor() {
    return renderHook(() => useTheme()).result.current.buttonHoveredBG;
}

describe('MenuItem.SharedBackground', () => {
    let pressedBackgroundColor: string;

    beforeAll(() => {
        pressedBackgroundColor = getPressedBackgroundColor();
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    it('paints the pressed background behind the whole block while its row is pressed', async () => {
        // Given an interactive row with a status message below it, both inside one shared background
        renderSharedBackgroundRow(jest.fn());
        await waitForBatchedUpdatesWithAct();
        expect(getSharedBackgroundView()).not.toHaveStyle({backgroundColor: pressedBackgroundColor});

        // When the row is pressed in
        fireEvent(screen.getByLabelText(ROW_ACCESSIBILITY_LABEL), 'pressIn');

        // Then the shared background, not just the row, shows the pressed background, so the message under the row darkens with it
        expect(getSharedBackgroundView()).toHaveStyle({backgroundColor: pressedBackgroundColor});

        // When the press ends
        fireEvent(screen.getByLabelText(ROW_ACCESSIBILITY_LABEL), 'pressOut');

        // Then the block goes back to no background
        expect(getSharedBackgroundView()).not.toHaveStyle({backgroundColor: pressedBackgroundColor});
    });

    it('does not paint a pressed background for a row that has no press action', async () => {
        // Given a read-only row inside a shared background
        renderSharedBackgroundRow();
        await waitForBatchedUpdatesWithAct();

        // When the row is pressed in
        fireEvent(screen.getByLabelText(ROW_ACCESSIBILITY_LABEL), 'pressIn');

        // Then the block shows no press feedback, because pressing the row does nothing
        expect(getSharedBackgroundView()).not.toHaveStyle({backgroundColor: pressedBackgroundColor});
    });
});
