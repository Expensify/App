import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {setForceOffline} from '@libs/NetworkState';

import ConnectionCard from '@pages/workspace/connections/ConnectionCard';
import type {ConnectionListing} from '@pages/workspace/connections/types';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CONNECT_ERROR = 'Zoho Books organizations with multiple locations are not supported yet.';

function renderCard(listing: ConnectionListing) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <ConnectionCard
                listing={listing}
                shouldUseFullWidth
            />
        </ComposeProviders>,
    );
}

describe('ConnectionCard', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(async () => {
        setForceOffline(false);
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    afterEach(() => setForceOffline(false));

    it.each([false, true])('configures a connected card through its row and button when broken=%s', async (isBroken) => {
        // Given a connected integration with its Configure or Fix action.
        const onConfigure = jest.fn();
        const onConnect = jest.fn();
        renderCard({key: 'connected', category: CONST.TAB.CONNECTIONS.ACCOUNTING, title: 'Connected integration', status: {isBroken, message: 'Connection status'}, onConfigure, onConnect});
        await waitForBatchedUpdatesWithAct();

        // When either entry point is pressed.
        fireEvent.press(screen.getByLabelText('Connected integration, Connection status'), {nativeEvent: {}});
        fireEvent.press(screen.getByText(translateLocal(isBroken ? 'workspace.connections.fix' : 'workspace.connections.configure')));

        // Then both configure the existing connection instead of connecting again.
        expect(onConfigure).toHaveBeenCalledTimes(2);
        expect(onConnect).not.toHaveBeenCalled();
    });

    it.each(['offline', 'loading'] as const)('blocks a disconnected integration while %s', async (state) => {
        // Given a connection action that is unavailable.
        setForceOffline(state === 'offline');
        const onConnect = jest.fn();
        renderCard({key: 'unavailable', category: CONST.TAB.CONNECTIONS.ACCOUNTING, title: 'Unavailable integration', isLoading: state === 'loading', onConnect});
        await waitForBatchedUpdatesWithAct();

        // When the row is pressed.
        fireEvent.press(screen.getByLabelText('Unavailable integration'), {nativeEvent: {}});

        // Then setup remains blocked.
        expect(onConnect).not.toHaveBeenCalled();
    });

    it('keeps the partner offer independent from connecting', async () => {
        // Given a partner offer with its own destination.
        const onOfferPress = jest.fn();
        const onConnect = jest.fn();
        renderCard({key: 'offer', category: CONST.TAB.CONNECTIONS.ACCOUNTING, title: 'Partner integration', offer: {onPress: onOfferPress}, onConnect});
        await waitForBatchedUpdatesWithAct();

        // When the offer is pressed.
        fireEvent.press(screen.getByText(translateLocal('workspace.connections.offer')));

        // Then only the offer opens.
        expect(onOfferPress).toHaveBeenCalledTimes(1);
        expect(onConnect).not.toHaveBeenCalled();
    });

    it('shows a failed connect as broken with its reason, and still lets the admin retry', async () => {
        // Given a disconnected Zoho Books card whose last connect flow failed, so the backend left the reason on the policy
        const onConnect = jest.fn();
        const onConfigure = jest.fn();
        renderCard({
            key: CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS,
            category: CONST.TAB.CONNECTIONS.ACCOUNTING,
            title: 'Zoho Books',
            connectError: CONNECT_ERROR,
            onConnect,
            onConfigure,
        });
        await waitForBatchedUpdatesWithAct();

        // When the admin presses the card
        // MenuItem only runs onPress with the press event, so the test passes one
        fireEvent.press(screen.getByLabelText(`Zoho Books, ${CONNECT_ERROR}`), {nativeEvent: {}});

        // Then it reads like a broken connection, with the reason next to the badge so the admin knows why it didn't connect,
        // and pressing it starts the connect flow again, because nothing is connected yet to configure
        expect(screen.getByText(translateLocal('workspace.connections.broken'))).toBeOnTheScreen();
        expect(screen.getByText(CONNECT_ERROR)).toBeOnTheScreen();
        expect(onConnect).toHaveBeenCalledTimes(1);
        expect(onConfigure).not.toHaveBeenCalled();
    });

    it('shows no status on an available card without a connect error', async () => {
        // Given a disconnected Zoho Books card that never failed to connect
        renderCard({
            key: CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS,
            category: CONST.TAB.CONNECTIONS.ACCOUNTING,
            title: 'Zoho Books',
            onConnect: jest.fn(),
        });
        await waitForBatchedUpdatesWithAct();

        // When the card is shown
        const brokenBadge = screen.queryByText(translateLocal('workspace.connections.broken'));

        // Then it has no badge, so only a failed connect marks an available integration as broken
        expect(brokenBadge).not.toBeOnTheScreen();
    });
});
