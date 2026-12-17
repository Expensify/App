import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import FlatNavAnnouncementCard from '@components/Navigation/FlatNavigationBar/FlatNavAnnouncement/FlatNavAnnouncementCard';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import variables from '@styles/variables';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const ANCHOR_CENTER_Y = 300;

function renderCard(onDismiss = jest.fn()) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <FlatNavAnnouncementCard
                anchorCenterY={ANCHOR_CENTER_Y}
                onDismiss={onDismiss}
            />
        </ComposeProviders>,
    );
    return onDismiss;
}

describe('FlatNavAnnouncementCard', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdatesWithAct();
    });

    it('tells that the Spend page was split and points at the row it is anchored to', async () => {
        // Given the middle of the row the card is anchored to
        // When the card renders
        renderCard();
        await waitForBatchedUpdatesWithAct();

        // Then it shows the announcement copy
        expect(screen.getByText(translateLocal('flatNavAnnouncement.title'))).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('flatNavAnnouncement.body'))).toBeOnTheScreen();

        // And it sits so that its pointer, a fixed distance below its top, lands on the middle of the row
        expect(screen.getByTestId('FlatNavAnnouncementCard')).toHaveStyle({top: ANCHOR_CENTER_Y - variables.flatNavAnnouncementPointerOffset});
    });

    it('reports a press on Dismiss', async () => {
        // Given the card on screen
        const onDismiss = renderCard();
        await waitForBatchedUpdatesWithAct();

        // When the user presses Dismiss
        fireEvent.press(screen.getByText(translateLocal('common.dismiss')));

        // Then the card asks to be dismissed, which is what stores the dismissal
        expect(onDismiss).toHaveBeenCalledTimes(1);
    });
});
