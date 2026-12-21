import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as UserActions from '@libs/actions/User';
import {translate} from '@libs/Localize';

import DynamicNewContactMethodPage from '@pages/settings/Profile/Contacts/DynamicNewContactMethodPage';

import DelegateNoAccessModalProvider from '@src/components/DelegateNoAccessModalProvider';
import LockedAccountModalProvider from '@src/components/LockedAccountModalProvider';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => ''));

describe('DynamicNewContactMethodPage', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        return Onyx.clear();
    });

    function renderPage() {
        return render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, LockedAccountModalProvider, DelegateNoAccessModalProvider]}>
                <DynamicNewContactMethodPage />
            </ComposeProviders>,
        );
    }

    it('shows the Send code via WhatsApp checkbox for US phones under smsCardAlerts and passes sendViaWhatsApp on submit', async () => {
        // Given a user adding a new contact method, initially without the smsCardAlerts beta
        const addSpy = jest.spyOn(UserActions, 'addNewContactMethod').mockImplementation(jest.fn());
        await Onyx.merge(ONYXKEYS.COUNTRY_CODE, 1);
        await Onyx.merge(ONYXKEYS.PENDING_CONTACT_ACTION, {validateActionCode: '654321'});
        await waitForBatchedUpdates();

        try {
            renderPage();
            await waitForBatchedUpdatesWithAct();

            const checkboxLabel = translate(CONST.LOCALES.EN, 'contacts.sendCodeViaWhatsApp');
            const whatsAppOnlyNote = translate(CONST.LOCALES.EN, 'contacts.whatsAppOnlyDisclosure');
            const input = screen.getByLabelText(`${translate(CONST.LOCALES.EN, 'common.email')}/${translate(CONST.LOCALES.EN, 'common.phoneNumber')}`);

            // Then without the beta, neither the checkbox nor the WhatsApp-only note is shown
            fireEvent.changeText(input, '+14155550199');
            expect(screen.queryByText(checkboxLabel)).toBeNull();
            expect(screen.queryByText(whatsAppOnlyNote)).toBeNull();

            // When the smsCardAlerts beta is enabled
            await act(async () => {
                await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
            });
            await waitForBatchedUpdatesWithAct();

            // Then emails hide both WhatsApp controls, while US numbers show the optional checkbox
            fireEvent.changeText(input, 'newuser@example.com');
            expect(screen.queryByText(checkboxLabel)).toBeNull();
            expect(screen.queryByText(whatsAppOnlyNote)).toBeNull();

            fireEvent.changeText(input, '+14155550199');
            expect(screen.getByText(checkboxLabel)).toBeOnTheScreen();
            expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsAppDisclosure'))).toBeOnTheScreen();
            expect(screen.queryByText(whatsAppOnlyNote)).toBeNull();

            fireEvent.press(screen.getByRole('checkbox', {name: checkboxLabel}));
            fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'common.add')));
            await waitForBatchedUpdatesWithAct();

            // Then addNewContactMethod is called with sendViaWhatsApp=true
            expect(addSpy).toHaveBeenCalledWith('+14155550199@expensify.sms', '654321', true);
        } finally {
            addSpy.mockRestore();
        }
    });

    it('shows the WhatsApp-only note for non-US phones under smsCardAlerts and automatically submits sendViaWhatsApp=true', async () => {
        // Given a beta user adding a non-US phone number (Canada)
        const addSpy = jest.spyOn(UserActions, 'addNewContactMethod').mockImplementation(jest.fn());
        await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        await Onyx.merge(ONYXKEYS.COUNTRY_CODE, 1);
        await Onyx.merge(ONYXKEYS.PENDING_CONTACT_ACTION, {validateActionCode: '654321'});
        await waitForBatchedUpdates();

        try {
            renderPage();
            await waitForBatchedUpdatesWithAct();

            const checkboxLabel = translate(CONST.LOCALES.EN, 'contacts.sendCodeViaWhatsApp');
            const whatsAppOnlyNote = translate(CONST.LOCALES.EN, 'contacts.whatsAppOnlyDisclosure');
            const input = screen.getByLabelText(`${translate(CONST.LOCALES.EN, 'common.email')}/${translate(CONST.LOCALES.EN, 'common.phoneNumber')}`);

            // When a valid non-US phone number is entered and submitted without toggling any checkbox
            fireEvent.changeText(input, '+16475551234');
            expect(screen.queryByText(checkboxLabel)).toBeNull();
            expect(screen.getByText(whatsAppOnlyNote)).toBeOnTheScreen();

            fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'common.add')));
            await waitForBatchedUpdatesWithAct();

            // Then addNewContactMethod automatically sends sendViaWhatsApp=true
            expect(addSpy).toHaveBeenCalledWith('+16475551234@expensify.sms', '654321', true);
        } finally {
            addSpy.mockRestore();
        }
    });
});
