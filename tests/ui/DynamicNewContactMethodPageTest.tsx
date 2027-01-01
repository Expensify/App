import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as UserActions from '@libs/actions/User';
import {translate} from '@libs/Localize';
import Navigation from '@libs/Navigation/Navigation';

import DynamicNewContactMethodPage from '@pages/settings/Profile/Contacts/DynamicNewContactMethodPage';

import DelegateNoAccessModalProvider from '@src/components/DelegateNoAccessModalProvider';
import LockedAccountModalProvider from '@src/components/LockedAccountModalProvider';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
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

    it('allows connecting WhatsApp to an already-validated phone not yet in nvp_whatsAppPhones', async () => {
        // Given a beta user with an already-validated US phone not yet connected to WhatsApp
        const existingUsE164 = '+14155550199';
        const existingUsPhone = `${existingUsE164}${CONST.SMS.DOMAIN}`;
        const addSpy = jest.spyOn(UserActions, 'addNewContactMethod').mockImplementation(jest.fn());
        const whatsAppSpy = jest.spyOn(UserActions, 'setContactMethodWhatsAppPreference').mockImplementation(jest.fn());
        jest.mocked(Navigation.goBack).mockClear();

        await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        await Onyx.merge(ONYXKEYS.COUNTRY_CODE, 1);
        await Onyx.merge(ONYXKEYS.PENDING_CONTACT_ACTION, {validateActionCode: '654321'});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${existingUsPhone}`]: {partnerID: 1, partnerUserID: existingUsPhone, validatedDate: '2024-01-01'},
        });
        await waitForBatchedUpdates();

        try {
            renderPage();
            await waitForBatchedUpdatesWithAct();

            const checkboxLabel = translate(CONST.LOCALES.EN, 'contacts.sendCodeViaWhatsApp');
            const input = screen.getByLabelText(`${translate(CONST.LOCALES.EN, 'common.email')}/${translate(CONST.LOCALES.EN, 'common.phoneNumber')}`);

            // When submitting the validated phone with Send code via WhatsApp checked
            fireEvent.changeText(input, existingUsE164);
            fireEvent.press(screen.getByRole('checkbox', {name: checkboxLabel}));
            fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'common.add')));
            await waitForBatchedUpdatesWithAct();

            // Then it connects WhatsApp via setContactMethodWhatsAppPreference and navigates back instead of calling addNewContactMethod
            expect(whatsAppSpy).toHaveBeenCalledWith(existingUsPhone, true);
            expect(Navigation.goBack).toHaveBeenCalled();
            expect(addSpy).not.toHaveBeenCalled();

            // And the magic code is cleared, because connecting WhatsApp doesn't use it and it would stay in storage
            expect(await getOnyxValue(ONYXKEYS.PENDING_CONTACT_ACTION)).toBeUndefined();
        } finally {
            addSpy.mockRestore();
            whatsAppSpy.mockRestore();
        }
    });

    const connectedUsE164 = '+12125550142';
    it.each([
        ['unchecked on an existing US phone', '+14155550199', false, {}],
        ['already connected in nvp_whatsAppPhones', connectedUsE164, true, {[connectedUsE164]: true}],
    ])('rejects an already-validated phone when %s', async (_label, phoneE164, shouldCheckWhatsApp, whatsAppPhones) => {
        // Given a beta user with an already-validated phone
        const phoneLogin = `${phoneE164}${CONST.SMS.DOMAIN}`;
        const whatsAppSpy = jest.spyOn(UserActions, 'setContactMethodWhatsAppPreference').mockImplementation(jest.fn());

        await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        await Onyx.merge(ONYXKEYS.COUNTRY_CODE, 1);
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${phoneLogin}`]: {partnerID: 1, partnerUserID: phoneLogin, validatedDate: '2024-01-01'},
        });
        await Onyx.merge(ONYXKEYS.NVP_WHATSAPP_PHONES, whatsAppPhones);
        await waitForBatchedUpdates();

        try {
            renderPage();
            await waitForBatchedUpdatesWithAct();

            const input = screen.getByLabelText(`${translate(CONST.LOCALES.EN, 'common.email')}/${translate(CONST.LOCALES.EN, 'common.phoneNumber')}`);
            fireEvent.changeText(input, phoneE164);
            if (shouldCheckWhatsApp) {
                fireEvent.press(screen.getByRole('checkbox', {name: translate(CONST.LOCALES.EN, 'contacts.sendCodeViaWhatsApp')}));
            }
            fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'common.add')));
            await waitForBatchedUpdatesWithAct();

            // Then the duplicate contact method validation error is shown and no WhatsApp preference call is made
            expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.genericFailureMessages.enteredMethodIsAlreadySubmitted'))).toBeOnTheScreen();
            expect(whatsAppSpy).not.toHaveBeenCalled();
        } finally {
            whatsAppSpy.mockRestore();
        }
    });
});
