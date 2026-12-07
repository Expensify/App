import {render, screen} from '@testing-library/react-native';

import MenuItem from '@components/MenuItem';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Text is only selectable on web, so a test picks the platform the value renders on.
let mockPlatform: string = CONST.PLATFORM.WEB;
jest.mock('@libs/getPlatform', () => ({
    __esModule: true,
    default: () => mockPlatform,
}));

const VALUE = 'Team lunch';

const renderValue = (isSelectable: boolean, isDisabled = false) =>
    render(
        <OnyxListItemProvider>
            <MenuItem.Root
                onPress={jest.fn()}
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                shouldAllowTextSelection={isSelectable}
                isDisabled={isDisabled}
            >
                <MenuItem.Row>
                    <MenuItem.Content>
                        <MenuItem.FieldValueHTML isSelectable={isSelectable}>{VALUE}</MenuItem.FieldValueHTML>
                    </MenuItem.Content>
                </MenuItem.Row>
            </MenuItem.Root>
        </OnyxListItemProvider>,
    );

// Counted in the rendered tree's JSON, where each element carries its `dataSet`.
const countCopyableValues = () => JSON.stringify(screen.toJSON()).split(`"${CONST.COPYABLE_TEXT_ELEMENT}":true`).length - 1;

describe('MenuItem.FieldValueHTML', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        mockPlatform = CONST.PLATFORM.WEB;
    });

    it('marks a selectable value as copyable text on web', async () => {
        // Given a field value that asks to be selectable, on web
        renderValue(true);
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        // Then the value carries the marker a press on the row checks before it starts a text selection, so the user
        // can select and copy the value instead of only pressing the row
        expect(screen.getByText(VALUE)).toBeOnTheScreen();
        expect(countCopyableValues()).toBe(1);
    });

    it('leaves a value unmarked unless it asks to be selectable', async () => {
        // Given a field value that does not ask to be selectable, the way every existing row uses it
        renderValue(false);
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        // Then nothing is marked as copyable, so those rows keep pressing as they did
        expect(countCopyableValues()).toBe(0);
    });

    it('does not mark a selectable value on a disabled row', async () => {
        // Given a field value that asks to be selectable, on a row that can be pressed but is disabled
        renderValue(true, true);
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        // Then the value is not marked, so a disabled row keeps its text out of a selection the way its other leaves do
        expect(screen.getByText(VALUE)).toBeOnTheScreen();
        expect(countCopyableValues()).toBe(0);
    });

    it('does not mark a selectable value on native, where text cannot be selected', async () => {
        // Given a field value that asks to be selectable, on a native platform
        mockPlatform = CONST.PLATFORM.ANDROID;
        renderValue(true);
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        // Then the value is not marked, since the marker only means something to web's text selection
        expect(countCopyableValues()).toBe(0);
    });
});
