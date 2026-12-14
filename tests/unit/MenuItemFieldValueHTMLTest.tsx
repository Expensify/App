import {render, screen} from '@testing-library/react-native';

import BaseHTMLEngineProvider from '@components/HTMLEngineProvider/BaseHTMLEngineProvider';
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

type RenderValueOptions = {
    isSelectable: boolean;
    isDisabled?: boolean;
    value?: string;

    /** What HTMLEngineProvider gives rendered HTML: selectable on wide layouts, unselectable on narrow touch layouts */
    isHTMLSelectable?: boolean;
};

const renderValue = ({isSelectable, isDisabled = false, value = VALUE, isHTMLSelectable = false}: RenderValueOptions) =>
    render(
        <OnyxListItemProvider>
            <BaseHTMLEngineProvider textSelectable={isHTMLSelectable}>
                <MenuItem.Root
                    onPress={jest.fn()}
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    shouldAllowTextSelection={isSelectable}
                    isDisabled={isDisabled}
                >
                    <MenuItem.Row>
                        <MenuItem.Content>
                            <MenuItem.FieldValueHTML isSelectable={isSelectable}>{value}</MenuItem.FieldValueHTML>
                        </MenuItem.Content>
                    </MenuItem.Row>
                </MenuItem.Root>
            </BaseHTMLEngineProvider>
        </OnyxListItemProvider>,
    );

// Text marked unselectable, counted in the rendered tree's JSON, where each text carries its `selectable` prop.
const countUnselectableTexts = () => JSON.stringify(screen.toJSON()).split('"selectable":false').length - 1;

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
        renderValue({isSelectable: true});
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        // Then the value carries the marker a press on the row checks before it starts a text selection, so the user
        // can select and copy the value instead of only pressing the row
        expect(screen.getByText(VALUE)).toBeOnTheScreen();
        expect(countCopyableValues()).toBe(1);
    });

    it('leaves a value unmarked unless it asks to be selectable', async () => {
        // Given a field value that does not ask to be selectable, the way every existing row uses it
        renderValue({isSelectable: false});
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        // Then nothing is marked as copyable, so those rows keep pressing as they did
        expect(countCopyableValues()).toBe(0);
    });

    it('keeps a selectable value with markup selectable where the HTML renderer turns selection off', async () => {
        // Given a selectable value with markup, under the HTML provider a narrow touch layout gets
        renderValue({isSelectable: true, value: '<strong>Team</strong> lunch'});
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        // Then none of its text is marked unselectable, since a text node's own setting wins over the copyable wrapper's
        expect(screen.getByText('Team')).toBeOnTheScreen();
        expect(countUnselectableTexts()).toBe(0);
    });

    it('leaves the HTML renderer to decide for a value that does not ask to be selectable', async () => {
        // Given a value with markup that does not ask to be selectable, the way every other row uses it, on a wide layout
        // where the HTML provider lets text be selected
        renderValue({isSelectable: false, value: '<strong>Team</strong> lunch', isHTMLSelectable: true});
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        // Then its text keeps the provider's setting, so the opt-in doesn't change what other rows can select
        expect(screen.getByText('Team')).toBeOnTheScreen();
        expect(countUnselectableTexts()).toBe(0);
    });

    it('does not mark a selectable value on a disabled row', async () => {
        // Given a field value that asks to be selectable, on a row that can be pressed but is disabled
        renderValue({isSelectable: true, isDisabled: true});
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        // Then the value is not marked, so a disabled row keeps its text out of a selection the way its other leaves do
        expect(screen.getByText(VALUE)).toBeOnTheScreen();
        expect(countCopyableValues()).toBe(0);
    });

    it('does not mark a selectable value on native, where text cannot be selected', async () => {
        // Given a field value that asks to be selectable, on a native platform
        mockPlatform = CONST.PLATFORM.ANDROID;
        renderValue({isSelectable: true});
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        // Then the value is not marked, since the marker only means something to web's text selection
        expect(countCopyableValues()).toBe(0);
    });
});
