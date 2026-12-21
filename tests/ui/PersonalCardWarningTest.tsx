import {act, cleanup, fireEvent, render, screen} from '@testing-library/react-native';

import Navigation from '@navigation/Navigation';

import PersonalCardWarning from '@pages/settings/Wallet/PersonalCards/PersonalCardWarning';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@navigation/Navigation', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useActiveAdminPolicies', () => jest.fn(() => []));
jest.mock('@hooks/useCardFeedsForActivePolicies', () => jest.fn(() => ({cardFeedsByPolicy: {}})));
jest.mock('@components/RenderHTML', () => jest.fn(() => null));
jest.mock('@components/HeaderPageLayout', () =>
    jest.fn(({children, footer}: {children: React.ReactNode; footer: React.ReactNode}) => (
        <>
            {children}
            {footer}
        </>
    )),
);

describe('PersonalCardWarning', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        cleanup();
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('remembers that the user confirmed a personal card, so the multiple cards warning is skipped later in the flow', async () => {
        // Given the "Is this a personal card?" warning
        render(<PersonalCardWarning />);

        // When the user confirms it is a personal card
        fireEvent.press(screen.getByTestId('confirmation-secondary-button'));
        await waitForBatchedUpdatesWithAct();

        // Then the add card flow knows the user saw this warning, and opens
        const flow = await Onyx.get(ONYXKEYS.ADD_NEW_PERSONAL_CARD);
        expect(flow?.data?.hasSeenPersonalCardWarning).toBe(true);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_WALLET_PERSONAL_CARD_ADD_NEW);
    });
});
