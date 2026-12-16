import {act, fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import MenuItem from '@components/MenuItem';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useTheme from '@hooks/useTheme';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/DeviceCapabilities', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/DeviceCapabilities'),
    hasHoverSupport: () => true,
}));

// The Hoverable module resolves to its native variant in Jest, which ignores hover, so use the web implementation.
jest.mock('@components/Hoverable', () => jest.requireActual<{default: unknown}>('@components/Hoverable/ActiveHoverable').default);

const ROW_ACCESSIBILITY_LABEL = 'Business checking';

function setVisibilityState(visibilityState: DocumentVisibilityState) {
    Object.defineProperty(document, 'visibilityState', {value: visibilityState, configurable: true});
    act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
    });
}

describe('MenuItem.Root hover', () => {
    let hoveredBackgroundColor: string;

    beforeAll(() => {
        hoveredBackgroundColor = renderHook(() => useTheme()).result.current.hoverComponentBG;
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    afterEach(() => {
        Object.defineProperty(document, 'visibilityState', {value: 'visible', configurable: true});
    });

    it('drops the hover background when the page is hidden while the row is hovered', async () => {
        // Given an interactive row under the pointer
        render(
            <OnyxListItemProvider>
                <MenuItem.Root
                    accessibilityLabel={ROW_ACCESSIBILITY_LABEL}
                    onPress={jest.fn()}
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                >
                    <MenuItem.Row>
                        <MenuItem.Content>
                            <MenuItem.Title>{ROW_ACCESSIBILITY_LABEL}</MenuItem.Title>
                        </MenuItem.Content>
                    </MenuItem.Row>
                </MenuItem.Root>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();
        fireEvent(screen.getByLabelText(ROW_ACCESSIBILITY_LABEL), 'mouseEnter');
        expect(screen.getByLabelText(ROW_ACCESSIBILITY_LABEL)).toHaveStyle({backgroundColor: hoveredBackgroundColor});

        // When the user switches to another browser tab, which ends the hover without a mouseleave event
        setVisibilityState('hidden');

        // Then the row stops painting the hover background, so it isn't stuck highlighted when the user comes back
        expect(screen.getByLabelText(ROW_ACCESSIBILITY_LABEL)).not.toHaveStyle({backgroundColor: hoveredBackgroundColor});
    });
});
