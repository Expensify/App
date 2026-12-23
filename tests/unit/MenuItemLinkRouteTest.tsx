import {render, screen} from '@testing-library/react-native';

import MenuItem from '@components/MenuItem';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const TEST_ID = 'linked-menu-item';

async function renderRow(onPress?: () => void) {
    render(
        <OnyxListItemProvider>
            {/* eslint-disable-next-line hosted/no-deprecated-self-closing-jsx -- The settings sidebar rows still render the legacy MenuItem, so its link handling needs coverage too. */}
            <MenuItem
                title="Preferences"
                linkRoute={ROUTES.SETTINGS_PREFERENCES}
                onPress={onPress}
                pressableTestID={TEST_ID}
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            />
        </OnyxListItemProvider>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('MenuItem with linkRoute', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    it('renders an href when the row has an onPress', async () => {
        // Given a row that navigates on press
        // When it renders
        await renderRow(jest.fn());

        // Then it is a link, so it can be opened in a new tab
        expect(screen.getByTestId(TEST_ID).props.href).toBe(`/${ROUTES.SETTINGS_PREFERENCES}`);
    });

    it('renders no href when the row has no onPress', async () => {
        // Given a row with a link route but no action of its own
        // When it renders
        await renderRow();

        // Then it isn't a link, because a plain click would do nothing while a Cmd click would still navigate
        expect(screen.getByTestId(TEST_ID).props.href).toBeUndefined();
    });
});
