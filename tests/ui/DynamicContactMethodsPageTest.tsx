import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as UserActions from '@libs/actions/User';
import {translate} from '@libs/Localize';

import DynamicContactMethodsPage from '@pages/settings/Profile/Contacts/DynamicContactMethodsPage';

import FontUtils from '@styles/utils/FontUtils';

import DelegateNoAccessModalProvider from '@src/components/DelegateNoAccessModalProvider';
import LockedAccountModalProvider from '@src/components/LockedAccountModalProvider';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type ReactNative from 'react-native';
import type {ValueOf} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Mock navigation used by the page
jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    isTopmostRouteModalScreen: jest.fn(() => false),
}));

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => ''));

// Mock RenderHTML component
jest.mock('@components/RenderHTML', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');

    return ({html}: {html: string}) => {
        const plainText = html.replaceAll(/<[^>]*>/g, '');
        return ReactMock.createElement(Text, null, plainText);
    };
});

// Expose the indicator status while keeping the composed row and its accessibility label real.
jest.mock('@components/MenuItem/leaves/trailing/icons/MenuItemBrickRoadIndicator', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return ({status}: {status: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS>}) => ReactMock.createElement(Text, {testID: 'contact-method-indicator'}, `${status}-brickRoadIndicator`);
});

describe('DynamicContactMethodsPage', () => {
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
                <DynamicContactMethodsPage />
            </ComposeProviders>,
        );
    }

    it('renders contact titles with the regular font', async () => {
        // Given a validated primary contact method.
        const email = 'default@example.com';
        await Onyx.merge(ONYXKEYS.SESSION, {email});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${email}`]: {
                partnerID: 1,
                partnerUserID: email,
                validatedDate: '2024-01-01',
            },
        });
        await waitForBatchedUpdates();

        // When the composed contact row is rendered.
        renderPage();

        // Then its title retains the legacy basic title font rather than the bold default.
        expect(screen.getByText(email)).toHaveStyle(FontUtils.fontFamily.platform.EXP_NEUE);
    });

    it('sets error indicator when login has error fields', async () => {
        // Given a login list entry with errorFields set
        const defaultEmail = 'default@example.com';
        const otherEmail = 'other@example.com';
        Onyx.merge(ONYXKEYS.SESSION, {email: defaultEmail});
        Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {
                partnerID: 1,
                partnerUserID: defaultEmail,
                validatedDate: '2024-01-01',
            },
            [`1_${otherEmail}`]: {
                partnerID: 1,
                partnerUserID: otherEmail,
                validatedDate: '',
                errorFields: {
                    addedLogin: {field: 'dummy'},
                },
            },
        });
        await waitForBatchedUpdates();

        // When the contact methods are rendered.
        renderPage();

        let node = screen.getByRole('button', {name: new RegExp(defaultEmail)});

        // Then only the login with an error has an indicator.
        expect(within(node).queryByTestId('contact-method-indicator')).toBeNull();

        node = screen.getByRole('button', {name: new RegExp(otherEmail)});

        // DynamicContactMethodsPage sets brickRoadIndicator to 'error' when any errorFields are present
        expect(within(node).getByTestId('contact-method-indicator')).toHaveTextContent('error-brickRoadIndicator');

        // Verify that RBR disappears
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${otherEmail}`]: {
                partnerID: 1,
                partnerUserID: otherEmail,
                validatedDate: '2024-02-02',
                errorFields: null,
            },
        });

        // Wait for Onyx to notify the component's useOnyx subscriber before asserting
        await waitForBatchedUpdates();

        await waitFor(() => {
            node = screen.getByRole('button', {name: new RegExp(otherEmail)});

            // DynamicContactMethodsPage sets brickRoadIndicator to 'info' for non-default unvalidated logins
            expect(within(node).queryByTestId('contact-method-indicator')).toBeNull();
        });
    });

    it('sets info indicator when login is unvalidated and not default', async () => {
        // Given two logins: default (session email) validated, and another unvalidated
        const defaultEmail = 'default@example.com';
        const otherEmail = 'other@example.com';
        Onyx.merge(ONYXKEYS.SESSION, {email: defaultEmail});
        Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {
                partnerID: 1,
                partnerUserID: defaultEmail,
                validatedDate: '2024-01-01',
            },
            [`1_${otherEmail}`]: {
                partnerID: 1,
                partnerUserID: otherEmail,
                validatedDate: '',
            },
        });
        await waitForBatchedUpdates();

        // When the contact methods are rendered.
        renderPage();
        let node = screen.getByRole('button', {name: new RegExp(defaultEmail)});

        // Then only the unvalidated non-default login has an indicator.
        expect(within(node).queryByTestId('contact-method-indicator')).toBeNull();

        node = screen.getByRole('button', {name: new RegExp(otherEmail)});

        // DynamicContactMethodsPage sets brickRoadIndicator to 'info' for non-default unvalidated logins
        expect(within(node).getByTestId('contact-method-indicator')).toHaveTextContent('info-brickRoadIndicator');

        // Verify that GBR disappears
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${otherEmail}`]: {
                partnerID: 1,
                partnerUserID: otherEmail,
                validatedDate: '2024-02-02',
            },
        });

        // Wait for Onyx to notify the component's useOnyx subscriber before asserting
        await waitForBatchedUpdates();

        await waitFor(() => {
            node = screen.getByRole('button', {name: new RegExp(otherEmail)});

            expect(within(node).queryByTestId('contact-method-indicator')).toBeNull();
        });
    });

    it('shows the restricted switch message on the default row when the domain locks primary login', async () => {
        // Given a user on the smsCardAlerts beta with a validated default and secondary contact method on a locked domain
        const domain = 'example.com';
        const defaultEmail = `default@${domain}`;
        const otherEmail = `other@${domain}`;
        const securityGroupID = '123456';
        const ownerAccountID = 42;
        await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        await Onyx.merge(ONYXKEYS.SESSION, {email: defaultEmail});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {
                partnerID: 1,
                partnerUserID: defaultEmail,
                validatedDate: '2024-01-01',
            },
            [`1_${otherEmail}`]: {
                partnerID: 1,
                partnerUserID: otherEmail,
                validatedDate: '2024-01-02',
            },
        });
        await Onyx.merge(ONYXKEYS.MY_DOMAIN_SECURITY_GROUPS, {[domain]: {securityGroupID, ownerAccountID}});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP}${securityGroupID}_${ownerAccountID}`, {
            enableRestrictedPrimaryLogin: true,
        });
        await waitForBatchedUpdates();

        // When the contact methods page is rendered
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the restricted switch message is shown once, on the default row
        const restrictedMessage = translate(CONST.LOCALES.EN, 'contacts.yourDefaultContactMethodRestrictedSwitch');
        expect(screen.getAllByText(restrictedMessage)).toHaveLength(1);

        // When the domain no longer restricts changing the primary login
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP}${securityGroupID}_${ownerAccountID}`, {
                enableRestrictedPrimaryLogin: false,
            });
        });
        await waitForBatchedUpdatesWithAct();

        // Then the restricted switch message is no longer shown
        expect(screen.queryByText(restrictedMessage)).toBeNull();
    });

    it('appends the WhatsApp intro copy only when smsCardAlerts beta is enabled', async () => {
        // Given a user without the smsCardAlerts beta
        const defaultEmail = 'default@example.com';
        await Onyx.merge(ONYXKEYS.SESSION, {email: defaultEmail});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {partnerID: 1, partnerUserID: defaultEmail, validatedDate: '2024-01-01'},
        });
        await waitForBatchedUpdates();

        // When the contact methods page is rendered without the beta
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the WhatsApp intro sentence is not appended
        const whatsAppHelpText = translate(CONST.LOCALES.EN, 'contacts.whatsAppHelpText');
        expect(screen.queryByText(new RegExp(whatsAppHelpText))).toBeNull();

        // When the smsCardAlerts beta is enabled
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the WhatsApp intro sentence is appended to the existing help text
        expect(screen.getByText(new RegExp(whatsAppHelpText))).toBeOnTheScreen();
    });

    it('shows the WhatsApp badge on verified WhatsApp/non-US phones and only offers Switch to WhatsApp / Switch to SMS on US phones', async () => {
        // Given a beta user with a default email, a verified US WhatsApp phone, a verified US SMS phone, a verified non-US phone, and an unvalidated phone
        const defaultEmail = 'default@example.com';
        const usWhatsAppE164 = '+12125550142';
        const usSmsE164 = '+14155550199';
        const nonUsE164 = '+16475551234';
        const unvalidatedE164 = '+16505550100';
        const usWhatsAppPhone = `${usWhatsAppE164}${CONST.SMS.DOMAIN}`;
        const usSmsPhone = `${usSmsE164}${CONST.SMS.DOMAIN}`;
        const nonUsPhone = `${nonUsE164}${CONST.SMS.DOMAIN}`;
        const unvalidatedPhone = `${unvalidatedE164}${CONST.SMS.DOMAIN}`;
        const toggleSpy = jest.spyOn(UserActions, 'setContactMethodWhatsAppPreference').mockImplementation(jest.fn());

        await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        await Onyx.merge(ONYXKEYS.SESSION, {email: defaultEmail});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {partnerID: 1, partnerUserID: defaultEmail, validatedDate: '2024-01-01'},
            [`1_${usWhatsAppPhone}`]: {partnerID: 1, partnerUserID: usWhatsAppPhone, validatedDate: '2024-01-02'},
            [`1_${usSmsPhone}`]: {partnerID: 1, partnerUserID: usSmsPhone, validatedDate: '2024-01-03'},
            [`1_${nonUsPhone}`]: {partnerID: 1, partnerUserID: nonUsPhone, validatedDate: '2024-01-04'},
            [`1_${unvalidatedPhone}`]: {partnerID: 1, partnerUserID: unvalidatedPhone, validatedDate: ''},
        });
        await Onyx.merge(ONYXKEYS.NVP_WHATSAPP_PHONES, {[usWhatsAppE164]: true, [unvalidatedE164]: true});
        await waitForBatchedUpdates();

        try {
            // When the contact methods page is rendered
            renderPage();
            await waitForBatchedUpdatesWithAct();

            // Then both the verified US WhatsApp phone and the verified non-US phone display the WhatsApp badge, while US SMS and unvalidated rows do not
            expect(screen.getAllByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp'))).toHaveLength(2);

            // When opening the verified non-US phone row's menu first
            const moreButtons = screen.getAllByLabelText(translate(CONST.LOCALES.EN, 'common.more'));
            expect(moreButtons).toHaveLength(3);

            fireEvent.press(moreButtons[2], {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();

            // Then the menu opens without Switch to SMS or Switch to WhatsApp
            expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.useForAlerts'))).toBeOnTheScreen();
            expect(screen.queryByText(translate(CONST.LOCALES.EN, 'contacts.switchToSMS'))).toBeNull();
            expect(screen.queryByText(translate(CONST.LOCALES.EN, 'contacts.switchToWhatsApp'))).toBeNull();

            // When opening each verified US phone row's menu and pressing its channel switch item
            fireEvent.press(moreButtons[0], {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.switchToSMS')), {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(moreButtons[1], {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.switchToWhatsApp')), {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();

            // Then the US menu actions invoke setContactMethodWhatsAppPreference with the expected target state
            expect(toggleSpy).toHaveBeenCalledTimes(2);
            expect(toggleSpy).toHaveBeenNthCalledWith(1, usWhatsAppPhone, false);
            expect(toggleSpy).toHaveBeenNthCalledWith(2, usSmsPhone, true);
        } finally {
            toggleSpy.mockRestore();
        }
    });
});
